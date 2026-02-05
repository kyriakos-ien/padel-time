import { useState, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import Header from '../components/layout/Header';
import DatePicker from '../components/calendar/DatePicker';
import CalendarGrid from '../components/calendar/CalendarGrid';
import BookingSidebar from '../components/bookings/BookingSidebar';
import BookingPopup from '../components/bookings/BookingPopup';
import Button from '../components/ui/Button';
import { useAuthStore } from '../store/auth';
import { useClubCourts, useOperatingHours, useCalendarBookings } from '../hooks/queries';
import { useBookingActions } from '../hooks/useBookingActions';
import { useCalendarKeyboard } from '../hooks/useCalendarKeyboard';
import { formatDate, parseTimeToHour } from '../utils/date';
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

  const refreshBookings = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['bookings', club?.id, dateStr] });
  }, [queryClient, club?.id, dateStr]);

  // Booking CRUD
  const { handleCreateBooking, handleCancelBooking, handleMoveBooking } = useBookingActions({
    clubId: club?.id,
    date,
    bookings,
    onSuccess: refreshBookings,
  });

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

      <div className="flex-1 p-6 flex flex-col">
        {/* Toolbar */}
        <div className="flex items-center justify-between mb-4">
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
        <div className="flex items-center gap-6 mb-4">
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
          <div className="flex items-center gap-2 ml-4 text-xs text-text-tertiary">
            <span>Tip: Drag bookings to move them</span>
          </div>
        </div>

        {/* Calendar Grid */}
        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-text-secondary">Loading...</p>
          </div>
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
        bookings={bookings}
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
