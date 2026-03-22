import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Filter } from 'lucide-react';
import { startOfWeek, addDays, format } from 'date-fns';
import Header from '../components/layout/Header';
import DatePicker from '../components/calendar/DatePicker';
import CalendarGrid from '../components/calendar/CalendarGrid';
import WeekOverview from '../components/calendar/WeekOverview';
import BookingSidebar from '../components/bookings/BookingSidebar';
import BookingPopup from '../components/bookings/BookingPopup';
import RecurringConflictsModal from '../components/bookings/RecurringConflictsModal';
import Button from '../components/ui/Button';
import { cn } from '../utils/cn';
import { useAuthStore } from '../store/auth';
import { useClubCourts, useOperatingHours, useCalendarBookings, useWeekBookings } from '../hooks/queries';
import { useCreateBooking, useCancelBooking, useMoveBooking, useCreateRecurringBooking, useCancelBookingSeries } from '../hooks/mutations';
import { useQueryClient } from '@tanstack/react-query';
import { useCalendarKeyboard } from '../hooks/useCalendarKeyboard';
import { CalendarGridSkeleton } from '../components/ui/Skeleton';
import { formatDate, parseTimeToHour, buildLocalISO, getTimeInTimezone } from '../utils/date';
import { toast } from '../store/toast';
import { getCountryByName } from '../utils/countries';
import type { CalendarBooking, SlotDuration, RecurringBookingConflict, RecurrencePattern, SportType } from '../types';

function parseDateParam(dateStr: string | null): Date {
  if (!dateStr) return new Date();
  const parsed = new Date(dateStr + 'T00:00:00');
  return isNaN(parsed.getTime()) ? new Date() : parsed;
}

function formatDateParam(date: Date): string {
  return formatDate(date);
}

export default function CalendarPage() {
  const { club } = useAuthStore();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [date, setDate] = useState(() => parseDateParam(searchParams.get('date')));
  const dateStr = formatDateParam(date);
  const timezone = club?.timezone;
  const countryCode = getCountryByName(club?.country || '')?.code;
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');

  // React Query data
  const { data: courts = [], isLoading: courtsLoading } = useClubCourts(club?.id);
  const { data: operatingHours = [] } = useOperatingHours(club?.id);
  const { data: bookings = [], isLoading: bookingsLoading } = useCalendarBookings(club?.id, dateStr, timezone);

  // Week view data
  const weekStart = useMemo(() => startOfWeek(date, { weekStartsOn: 1 }), [date]);
  const weekEnd = useMemo(() => addDays(weekStart, 6), [weekStart]);
  const weekFromStr = useMemo(() => format(weekStart, 'yyyy-MM-dd'), [weekStart]);
  const weekToStr = useMemo(() => format(weekEnd, 'yyyy-MM-dd'), [weekEnd]);
  const { data: weekBookings = [], isLoading: weekLoading } = useWeekBookings(
    viewMode === 'week' ? club?.id : undefined,
    weekFromStr,
    weekToStr,
    timezone
  );

  const activeCourts = useMemo(() => courts.filter((c) => c.is_active), [courts]);
  const loading = courtsLoading || bookingsLoading;

  // Court sort & filter
  const [hiddenSports, setHiddenSports] = useState<Set<SportType>>(new Set());
  const [sportFilterOpen, setSportFilterOpen] = useState(false);
  const sportFilterRef = useRef<HTMLDivElement>(null);

  const availableSports = useMemo(() => {
    const sports = new Set(activeCourts.map(c => c.sport));
    return Array.from(sports).sort() as SportType[];
  }, [activeCourts]);

  // Default sort: by sport, then alphabetical
  const filteredCourts = useMemo(() => {
    return activeCourts
      .filter(c => !hiddenSports.has(c.sport))
      .sort((a, b) => a.sport.localeCompare(b.sport) || a.name.localeCompare(b.name));
  }, [activeCourts, hiddenSports]);

  const toggleSport = (sport: SportType) => {
    setHiddenSports(prev => {
      const next = new Set(prev);
      if (next.has(sport)) {
        next.delete(sport);
      } else {
        // Don't allow hiding all sports
        const visibleCount = availableSports.filter(s => !next.has(s)).length;
        if (visibleCount > 1) {
          next.add(sport);
        }
      }
      return next;
    });
  };

  // Close filter dropdown on click outside
  useEffect(() => {
    if (!sportFilterOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (sportFilterRef.current && !sportFilterRef.current.contains(e.target as Node)) {
        setSportFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [sportFilterOpen]);

  const activeFilterCount = hiddenSports.size;

  // Sync date to URL
  const handleDateChange = useCallback((newDate: Date) => {
    setDate(newDate);
    setSearchParams({ date: formatDateParam(newDate) }, { replace: true });
  }, [setSearchParams]);

  // Get the operating hours for the selected day
  const selectedDayHours = useMemo(() => {
    const weekday = date.getDay();
    return operatingHours.find(h => h.weekday === weekday);
  }, [date, operatingHours]);

  const isDayClosed = !selectedDayHours;

  const startHour = useMemo(() => {
    if (!selectedDayHours) return 9;
    return parseTimeToHour(selectedDayHours.open_time);
  }, [selectedDayHours]);

  const endHour = useMemo(() => {
    if (!selectedDayHours) return 23;
    return parseTimeToHour(selectedDayHours.close_time);
  }, [selectedDayHours]);

  const slotDurations: SlotDuration[] = useMemo(() => {
    return club?.slot_durations || [90];
  }, [club]);

  // Sidebar state
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedCourtId, setSelectedCourtId] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<number>(slotDurations[0] || 90);

  // Popup state — store ID only so it always reflects fresh data
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const selectedBooking = selectedBookingId ? bookings.find(b => b.id === selectedBookingId) ?? null : null;

  // Refresh bookings (for manual refresh after event player added)
  const refreshBookings = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['bookings'] });
  }, [queryClient]);

  // Recurring conflicts state
  const [recurringConflicts, setRecurringConflicts] = useState<RecurringBookingConflict[]>([]);
  const [pendingRecurringData, setPendingRecurringData] = useState<any>(null);

  // Booking mutations
  const createBookingMutation = useCreateBooking(club?.id);
  const cancelBookingMutation = useCancelBooking();
  const moveBookingMutation = useMoveBooking();
  const recurringBookingMutation = useCreateRecurringBooking(club?.id);
  const cancelSeriesMutation = useCancelBookingSeries(club?.id);

  const handleCreateBooking = useCallback(async (data: {
    court_id: string;
    start_at: string;
    duration_minutes: number;
    guest_id?: string;
    customer_name?: string;
    customer_phone?: string;
    notes?: string;
    players_count?: number;
    additional_players?: Array<{ name: string; phone: string }>;
  }) => {
    try {
      await createBookingMutation.mutateAsync(data);
      toast.success('Booking created');
    } catch {
      toast.error('Failed to create booking');
    }
  }, [createBookingMutation]);

  const handleCreateRecurringBooking = useCallback(async (data: {
    court_id: string;
    label: string;
    time: string;
    duration_minutes: number;
    start_date: string;
    recurrence: RecurrencePattern;
    guest_id?: string;
    customer_name?: string;
    customer_phone?: string;
    notes?: string;
    players_count?: number;
    skip_dates?: string[];
  }) => {
    try {
      const result = await recurringBookingMutation.mutateAsync(data);
      if (result.status === 'conflicts') {
        setRecurringConflicts(result.conflicts || []);
        setPendingRecurringData(data);
      } else {
        toast.success(`Recurring booking created (${result.bookings_created} sessions)`);
        setSidebarOpen(false);
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || 'Failed to create recurring booking';
      toast.error(msg);
    }
  }, [recurringBookingMutation]);

  const handleResolveConflicts = useCallback(async (skipDates: string[]) => {
    if (!pendingRecurringData) return;
    try {
      const result = await recurringBookingMutation.mutateAsync({
        ...pendingRecurringData,
        skip_dates: skipDates,
      });
      if (result.status === 'created') {
        toast.success(`Recurring booking created (${result.bookings_created} sessions)`);
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || 'Failed to create recurring booking';
      toast.error(msg);
    } finally {
      setRecurringConflicts([]);
      setPendingRecurringData(null);
      setSidebarOpen(false);
    }
  }, [pendingRecurringData, recurringBookingMutation]);

  const handleCancelSeries = useCallback(async (
    seriesId: string,
    scope: 'all' | 'future',
    fromDate?: string
  ) => {
    try {
      const result = await cancelSeriesMutation.mutateAsync({ seriesId, scope, fromDate });
      // Force refresh bookings cache immediately
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      toast.success(`Cancelled ${result.cancelled_count} booking${result.cancelled_count !== 1 ? 's' : ''}`);
    } catch {
      toast.error('Failed to cancel events');
    }
  }, [cancelSeriesMutation, queryClient]);

  const handleCancelBooking = useCallback(async (bookingId: string) => {
    // Optimistic update: immediately remove from cache
    const queryKey = ['bookings', club?.id, dateStr];
    const previousBookings = queryClient.getQueryData<CalendarBooking[]>(queryKey);

    queryClient.setQueryData<CalendarBooking[]>(queryKey, (old) =>
      old?.filter((b) => b.id !== bookingId)
    );

    try {
      await cancelBookingMutation.mutateAsync(bookingId);
      toast.success('Booking cancelled');
    } catch {
      // Rollback on error
      queryClient.setQueryData(queryKey, previousBookings);
      toast.error('Failed to cancel booking');
    }
  }, [cancelBookingMutation, club?.id, dateStr, queryClient]);

  const handleMoveBooking = useCallback(async (bookingId: string, newCourtId: string, newTime: string) => {
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking) return;

    // Skip if dropped back on the same spot
    const currentTime = getTimeInTimezone(new Date(booking.start_at), timezone);
    const currentTimeStr = `${String(currentTime.hours).padStart(2, '0')}:${String(currentTime.minutes).padStart(2, '0')}`;
    if (booking.court_id === newCourtId && currentTimeStr === newTime) return;

    // Calculate duration from existing booking
    const bookingStart = new Date(booking.start_at);
    const bookingEnd = new Date(booking.end_at);
    const durationMs = bookingEnd.getTime() - bookingStart.getTime();
    const bookingDuration = durationMs / (1000 * 60);

    // Check for conflicts with other active bookings on the target court
    const targetBookings = bookings.filter(
      (b) => b.court_id === newCourtId &&
             b.id !== bookingId &&
             b.status !== 'CANCELLED' &&
             b.status !== 'REFUNDED' &&
             b.status !== 'EXPIRED'
    );
    const newStartMinutes = parseInt(newTime.split(':')[0]) * 60 + parseInt(newTime.split(':')[1]);
    const newEndMinutes = newStartMinutes + bookingDuration;

    const hasConflict = targetBookings.some((b) => {
      const bStart = new Date(b.start_at);
      const bEnd = new Date(b.end_at);
      const bStartTime = getTimeInTimezone(bStart, timezone);
      const bEndTime = getTimeInTimezone(bEnd, timezone);
      const bStartMinutes = bStartTime.hours * 60 + bStartTime.minutes;
      const bEndMinutes = bEndTime.hours * 60 + bEndTime.minutes;
      return (newStartMinutes < bEndMinutes && newEndMinutes > bStartMinutes);
    });

    if (hasConflict) {
      toast.error('Cannot move booking: time slot is already occupied');
      return;
    }

    const newStartAt = buildLocalISO(date, newTime, timezone);
    const newEndAt = new Date(new Date(newStartAt).getTime() + durationMs).toISOString();

    // Optimistic update: immediately update the cache
    const queryKey = ['bookings', club?.id, dateStr];
    const previousBookings = queryClient.getQueryData<CalendarBooking[]>(queryKey);

    queryClient.setQueryData<CalendarBooking[]>(queryKey, (old) =>
      old?.map((b) =>
        b.id === bookingId
          ? { ...b, court_id: newCourtId, start_at: newStartAt, end_at: newEndAt }
          : b
      )
    );

    try {
      await moveBookingMutation.mutateAsync({
        bookingId,
        updates: { court_id: newCourtId, start_at: newStartAt },
      });
      toast.success('Booking moved');
    } catch {
      // Rollback on error
      queryClient.setQueryData(queryKey, previousBookings);
      toast.error('Failed to move booking');
    }
  }, [bookings, date, dateStr, club?.id, queryClient, moveBookingMutation]);

  // Keyboard navigation
  const openNewBooking = useCallback(() => {
    setSelectedCourtId(null);
    setSelectedTime(`${startHour.toString().padStart(2, '0')}:00`);
    setSidebarOpen(true);
  }, [startHour]);

  useCalendarKeyboard(date, handleDateChange, {
    onNewBooking: openNewBooking,
    disabled: sidebarOpen || !!selectedBooking,
  });

  const handleSlotClick = (courtId: string, time: string, duration?: number) => {
    setSelectedCourtId(courtId);
    setSelectedTime(time);
    setSelectedDuration(duration || slotDurations[0] || 90);
    setSidebarOpen(true);
  };

  const handleBookingClick = (booking: CalendarBooking) => {
    setSelectedBookingId(booking.id);
  };

  const handleWeekCellClick = useCallback((cellDate: Date, time: string) => {
    handleDateChange(cellDate);
    setViewMode('day');
    // Open sidebar for new booking at that time
    setSelectedCourtId(null);
    setSelectedTime(time);
    setSidebarOpen(true);
  }, [handleDateChange]);

  const getCourtName = (courtId: string) => {
    return activeCourts.find((c) => c.id === courtId)?.name || 'Unknown Court';
  };

  return (
    <div className="h-full flex flex-col">
      <Header title="Calendar" />

      <div className="flex-1 p-3 sm:p-6 flex flex-col">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <DatePicker date={date} onDateChange={handleDateChange} />
            <div className="flex bg-background-secondary rounded-lg p-0.5 border border-border">
              <button
                onClick={() => setViewMode('day')}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-colors',
                  viewMode === 'day'
                    ? 'bg-white text-text shadow-sm'
                    : 'text-text-secondary hover:text-text'
                )}
              >
                Day
              </button>
              <button
                onClick={() => setViewMode('week')}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-colors',
                  viewMode === 'week'
                    ? 'bg-white text-text shadow-sm'
                    : 'text-text-secondary hover:text-text'
                )}
              >
                Week
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Sport filter dropdown (only if multiple sports exist) */}
            {availableSports.length > 1 && (
              <div className="relative" ref={sportFilterRef}>
                <button
                  onClick={() => setSportFilterOpen(prev => !prev)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors',
                    activeFilterCount > 0
                      ? 'bg-primary/10 border-primary/30 text-primary'
                      : 'bg-background-secondary border-border text-text-secondary hover:text-text'
                  )}
                >
                  <Filter className="w-3.5 h-3.5" />
                  Courts
                  {activeFilterCount > 0 && (
                    <span className="ml-1 px-1.5 py-0.5 text-[10px] font-semibold bg-primary text-white rounded-full leading-none">
                      {availableSports.length - activeFilterCount}/{availableSports.length}
                    </span>
                  )}
                </button>
                {sportFilterOpen && (
                  <div className="absolute right-0 top-full mt-1 z-50 bg-background border border-border rounded-lg shadow-lg py-1 min-w-[180px]">
                    {availableSports.map(sport => {
                      const isVisible = !hiddenSports.has(sport);
                      const courtCount = activeCourts.filter(c => c.sport === sport).length;
                      return (
                        <button
                          key={sport}
                          onClick={() => toggleSport(sport)}
                          className="w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-background-secondary transition-colors"
                        >
                          <span className={cn(
                            'w-4 h-4 rounded border-2 flex items-center justify-center transition-colors flex-shrink-0',
                            isVisible
                              ? 'bg-primary border-primary'
                              : 'border-border'
                          )}>
                            {isVisible && (
                              <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </span>
                          <span className={cn('flex-1 text-left', !isVisible && 'text-text-tertiary')}>
                            {sport.charAt(0) + sport.slice(1).toLowerCase()}
                          </span>
                          <span className="text-xs text-text-tertiary">{courtCount}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {viewMode === 'day' && (
              <Button
                onClick={openNewBooking}
                disabled={isDayClosed}
              >
                <Plus className="w-4 h-4 mr-2" />
                New Booking
              </Button>
            )}
          </div>
        </div>

        {viewMode === 'day' ? (
          <>
            {/* Legend */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-6 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-booking-pending border-l-4 border-booking-pending-accent" />
                <span className="text-sm text-text-secondary">Pending</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-booking-confirmed border-l-4 border-booking-confirmed-accent" />
                <span className="text-sm text-text-secondary">Confirmed</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-booking-coaching border-l-4 border-booking-coaching-accent" />
                <span className="text-sm text-text-secondary">Coaching</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-booking-recurring border-l-4 border-booking-recurring-accent" />
                <span className="text-sm text-text-secondary">Recurring</span>
              </div>
              <div className="hidden sm:flex items-center gap-2 ml-4 text-xs text-text-tertiary">
                <span>Tip: Drag bookings to move them</span>
              </div>
            </div>

            {/* Calendar Grid */}
            {loading ? (
              <CalendarGridSkeleton columns={Math.min(filteredCourts.length || 4, 6)} />
            ) : isDayClosed ? (
              <div className="flex-1 flex items-center justify-center bg-white rounded-lg border border-border">
                <div className="text-center">
                  <p className="text-lg font-medium text-text-secondary mb-2">Closed</p>
                  <p className="text-sm text-text-tertiary">The club is closed on this day</p>
                </div>
              </div>
            ) : (
              <CalendarGrid
                courts={filteredCourts}
                bookings={bookings}
                startHour={startHour}
                endHour={endHour}
                slotDurations={slotDurations}
                onSlotClick={handleSlotClick}
                onBookingClick={handleBookingClick}
                onMoveBooking={handleMoveBooking}
                timezone={timezone}
              />
            )}
          </>
        ) : (
          <>
            {/* Week Legend */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-6 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-green-50 border border-green-200" />
                <span className="text-sm text-text-secondary">All free</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-emerald-50 border border-emerald-200" />
                <span className="text-sm text-text-secondary">Mostly free</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-orange-50 border border-orange-200" />
                <span className="text-sm text-text-secondary">Almost full</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-red-50 border border-red-200" />
                <span className="text-sm text-text-secondary">Full</span>
              </div>
              <div className="hidden sm:flex items-center gap-2 ml-4 text-xs text-text-tertiary">
                <span>Click a slot to create a booking</span>
              </div>
            </div>

            <WeekOverview
              date={date}
              bookings={weekBookings}
              courts={filteredCourts}
              operatingHours={operatingHours}
              slotMinutes={Math.min(...slotDurations)}
              timezone={timezone}
              onCellClick={handleWeekCellClick}
              isLoading={courtsLoading || weekLoading}
            />
          </>
        )}
      </div>

      {/* Sidebar for creating bookings */}
      <BookingSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        courts={filteredCourts}
        bookings={bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'PENDING_PAYMENT')}
        selectedCourtId={selectedCourtId}
        selectedTime={selectedTime}
        selectedDate={date}
        selectedDuration={selectedDuration}
        slotDurations={slotDurations}
        startHour={startHour}
        endHour={endHour}
        onSubmit={handleCreateBooking}
        onSubmitRecurring={handleCreateRecurringBooking}
        timezone={timezone}
        clubId={club?.id}
        countryCode={countryCode}
      />

      {/* Popup for viewing/editing bookings */}
      <BookingPopup
        booking={selectedBooking}
        onClose={() => setSelectedBookingId(null)}
        onCancel={handleCancelBooking}
        onCancelSeries={handleCancelSeries}
        courtName={selectedBooking ? getCourtName(selectedBooking.court_id) : ''}
        clubId={club?.id}
        onBookingUpdated={refreshBookings}
        timezone={timezone}
        countryCode={countryCode}
      />

      {/* Recurring conflicts modal */}
      <RecurringConflictsModal
        isOpen={recurringConflicts.length > 0}
        conflicts={recurringConflicts}
        onClose={() => { setRecurringConflicts([]); setPendingRecurringData(null); }}
        onConfirm={handleResolveConflicts}
        loading={recurringBookingMutation.isPending}
      />
    </div>
  );
}
