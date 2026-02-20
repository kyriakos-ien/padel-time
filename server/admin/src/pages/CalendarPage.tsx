import { useState, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import Header from '../components/layout/Header';
import DatePicker from '../components/calendar/DatePicker';
import CalendarGrid from '../components/calendar/CalendarGrid';
import BookingSidebar from '../components/bookings/BookingSidebar';
import BookingPopup from '../components/bookings/BookingPopup';
import Button from '../components/ui/Button';
import { useAuthStore } from '../store/auth';
import { useClubCourts, useOperatingHours, useCalendarBookings } from '../hooks/queries';
import { useCreateBooking, useCancelBooking, useMoveBooking } from '../hooks/mutations';
import { useQueryClient } from '@tanstack/react-query';
import { useCalendarKeyboard } from '../hooks/useCalendarKeyboard';
import { CalendarGridSkeleton } from '../components/ui/Skeleton';
import { formatDate, parseTimeToHour } from '../utils/date';
import { toast } from '../store/toast';
import type { CalendarBooking, SlotDuration } from '../types';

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

  // React Query data
  const { data: courts = [], isLoading: courtsLoading } = useClubCourts(club?.id);
  const { data: operatingHours = [] } = useOperatingHours(club?.id);
  const { data: bookings = [], isLoading: bookingsLoading } = useCalendarBookings(club?.id, dateStr);

  const activeCourts = useMemo(() => courts.filter((c) => c.is_active), [courts]);
  const loading = courtsLoading || bookingsLoading;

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

  // Popup state
  const [selectedBooking, setSelectedBooking] = useState<CalendarBooking | null>(null);

  // Refresh bookings (for manual refresh after event player added)
  const refreshBookings = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['bookings'] });
  }, [queryClient]);

  // Booking mutations
  const createBookingMutation = useCreateBooking(club?.id);
  const cancelBookingMutation = useCancelBooking();
  const moveBookingMutation = useMoveBooking();

  const handleCreateBooking = useCallback(async (data: {
    court_id: string;
    start_at: string;
    duration_minutes: number;
    customer_name: string;
    customer_phone: string;
    notes?: string;
  }) => {
    try {
      await createBookingMutation.mutateAsync(data);
      toast.success('Booking created');
    } catch {
      toast.error('Failed to create booking');
    }
  }, [createBookingMutation]);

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
      const bStartMinutes = bStart.getHours() * 60 + bStart.getMinutes();
      const bEndMinutes = bEnd.getHours() * 60 + bEnd.getMinutes();
      return (newStartMinutes < bEndMinutes && newEndMinutes > bStartMinutes);
    });

    if (hasConflict) {
      toast.error('Cannot move booking: time slot is already occupied');
      return;
    }

    const newStartAt = `${formatDate(date)}T${newTime}:00`;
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
    setSelectedBooking(booking);
  };

  const getCourtName = (courtId: string) => {
    return activeCourts.find((c) => c.id === courtId)?.name || 'Unknown Court';
  };

  return (
    <div className="h-full flex flex-col">
      <Header title="Calendar" />

      <div className="flex-1 p-3 sm:p-6 flex flex-col">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <DatePicker date={date} onDateChange={handleDateChange} />
          <Button
            onClick={openNewBooking}
            disabled={isDayClosed}
          >
            <Plus className="w-4 h-4 mr-2" />
            New Booking
          </Button>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-6 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-booking-manual border-l-4 border-booking-manual-border" />
            <span className="text-sm text-text-secondary">Walk-in</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-booking-online border-l-4 border-booking-online-border" />
            <span className="text-sm text-text-secondary">Online</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-booking-pending border-l-4 border-booking-pending-border" />
            <span className="text-sm text-text-secondary">Open Game</span>
          </div>
          <div className="hidden sm:flex items-center gap-2 ml-4 text-xs text-text-tertiary">
            <span>Tip: Drag bookings to move them</span>
          </div>
        </div>

        {/* Calendar Grid */}
        {loading ? (
          <CalendarGridSkeleton columns={Math.min(activeCourts.length || 4, 6)} />
        ) : isDayClosed ? (
          <div className="flex-1 flex items-center justify-center bg-white rounded-lg border border-border">
            <div className="text-center">
              <p className="text-lg font-medium text-text-secondary mb-2">Closed</p>
              <p className="text-sm text-text-tertiary">The club is closed on this day</p>
            </div>
          </div>
        ) : (
          <CalendarGrid
            courts={activeCourts}
            bookings={bookings}
            startHour={startHour}
            endHour={endHour}
            slotDurations={slotDurations}
            onSlotClick={handleSlotClick}
            onBookingClick={handleBookingClick}
            onMoveBooking={handleMoveBooking}
          />
        )}
      </div>

      {/* Sidebar for creating bookings */}
      <BookingSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        courts={activeCourts}
        bookings={bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'PENDING_PAYMENT')}
        selectedCourtId={selectedCourtId}
        selectedTime={selectedTime}
        selectedDate={date}
        selectedDuration={selectedDuration}
        slotDurations={slotDurations}
        startHour={startHour}
        endHour={endHour}
        onSubmit={handleCreateBooking}
      />

      {/* Popup for viewing/editing bookings */}
      <BookingPopup
        booking={selectedBooking}
        onClose={() => setSelectedBooking(null)}
        onCancel={handleCancelBooking}
        courtName={selectedBooking ? getCourtName(selectedBooking.court_id) : ''}
        clubId={club?.id}
        onBookingUpdated={refreshBookings}
      />
    </div>
  );
}
