import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import Header from '../components/layout/Header';
import DatePicker from '../components/calendar/DatePicker';
import CalendarGrid from '../components/calendar/CalendarGrid';
import BookingSidebar from '../components/bookings/BookingSidebar';
import BookingPopup from '../components/bookings/BookingPopup';
import Button from '../components/ui/Button';
import { useAuthStore } from '../store/auth';
import { useClubDataStore } from '../store/clubData';
import { getCalendarBookings, createManualBooking, cancelBooking, updateBooking } from '../api/bookings';
import { parseTimeToHour } from '../utils/date';
import type { Court, CalendarBooking, ClubOpenHours, SlotDuration } from '../types';

// Parse date from URL param (YYYY-MM-DD format)
function parseDateParam(dateStr: string | null): Date {
  if (!dateStr) return new Date();
  const parsed = new Date(dateStr + 'T00:00:00');
  return isNaN(parsed.getTime()) ? new Date() : parsed;
}

// Format date for URL param (YYYY-MM-DD format)
function formatDateParam(date: Date): string {
  return date.toISOString().split('T')[0];
}

export default function CalendarPage() {
  const { club } = useAuthStore();
  const { getCourtsAndHours } = useClubDataStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [date, setDate] = useState(() => parseDateParam(searchParams.get('date')));

  // Sync date to URL
  const handleDateChange = useCallback((newDate: Date) => {
    setDate(newDate);
    setSearchParams({ date: formatDateParam(newDate) }, { replace: true });
  }, [setSearchParams]);
  const [courts, setCourts] = useState<Court[]>([]);
  const [bookings, setBookings] = useState<CalendarBooking[]>([]);
  const [operatingHours, setOperatingHours] = useState<ClubOpenHours[]>([]);
  const [loading, setLoading] = useState(true);
  const [initialLoadDone, setInitialLoadDone] = useState(false);

  // Get the operating hours for the selected day
  const selectedDayHours = useMemo(() => {
    const weekday = date.getDay(); // 0 = Sunday, 1 = Monday, etc.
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

  // Get slot durations from club settings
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

  // Load courts and operating hours once (cached)
  useEffect(() => {
    if (club) {
      loadClubData();
    }
  }, [club]);

  // Load bookings when date changes
  useEffect(() => {
    if (club && initialLoadDone) {
      loadBookings();
    }
  }, [date, initialLoadDone]);

  const loadClubData = async () => {
    if (!club) return;
    setLoading(true);

    try {
      const { courts: courtsData, operatingHours: hoursData } = await getCourtsAndHours(club.id);
      setCourts(courtsData.filter((c) => c.is_active));
      setOperatingHours(hoursData);

      // Now load bookings for the current date
      await loadBookings();
      setInitialLoadDone(true);
    } catch (error) {
      // Use mock data for demo
      setCourts([
        { id: '1', club_id: club.id, name: 'Court 1', type: 'INDOOR', sport: 'PADEL', is_active: true, created_at: '', updated_at: '' },
        { id: '2', club_id: club.id, name: 'Court 2', type: 'OUTDOOR', sport: 'PADEL', is_active: true, created_at: '', updated_at: '' },
        { id: '3', club_id: club.id, name: 'Tennis Court', type: 'OUTDOOR', sport: 'TENNIS', is_active: true, created_at: '', updated_at: '' },
      ]);

      // Mock operating hours (Mon-Sat 9:00-22:00, Sun closed)
      setOperatingHours([
        { id: 'h1', club_id: club.id, weekday: 1, open_time: '09:00:00', close_time: '22:00:00', created_at: '' },
        { id: 'h2', club_id: club.id, weekday: 2, open_time: '09:00:00', close_time: '22:00:00', created_at: '' },
        { id: 'h3', club_id: club.id, weekday: 3, open_time: '09:00:00', close_time: '22:00:00', created_at: '' },
        { id: 'h4', club_id: club.id, weekday: 4, open_time: '09:00:00', close_time: '22:00:00', created_at: '' },
        { id: 'h5', club_id: club.id, weekday: 5, open_time: '09:00:00', close_time: '22:00:00', created_at: '' },
        { id: 'h6', club_id: club.id, weekday: 6, open_time: '10:00:00', close_time: '20:00:00', created_at: '' },
        // Sunday (0) is not included = closed
      ]);

      // Load mock bookings
      await loadBookings();
      setInitialLoadDone(true);
    } finally {
      setLoading(false);
    }
  };

  const loadBookings = async () => {
    if (!club) return;

    try {
      const bookingsData = await getCalendarBookings(club.id, date.toISOString().split('T')[0]);
      setBookings(bookingsData);
    } catch (error) {
      // Mock bookings for demo
      const today = date.toISOString().split('T')[0];
      setBookings([
        {
          id: 'b1',
          type: 'PRIVATE',
          user_id: 'u1',
          club_id: club.id,
          court_id: '1',
          slot_id: 's1',
          start_at: `${today}T10:00:00`,
          end_at: `${today}T11:30:00`,
          status: 'CONFIRMED',
          price_total: 3000,
          currency: 'EUR',
          created_at: '',
          updated_at: '',
          customer_name: 'John Smith',
          customer_phone: '+34612345678',
          booking_source: 'ONLINE',
          payment_status: 'PAID',
        },
        {
          id: 'b2',
          type: 'PRIVATE',
          user_id: 'u2',
          club_id: club.id,
          court_id: '2',
          slot_id: 's2',
          start_at: `${today}T14:00:00`,
          end_at: `${today}T15:30:00`,
          status: 'CONFIRMED',
          price_total: 3000,
          currency: 'EUR',
          created_at: '',
          updated_at: '',
          customer_name: 'Maria Garcia',
          customer_phone: '+34698765432',
          booking_source: 'MANUAL',
        },
        {
          id: 'b3',
          type: 'PUBLIC_EVENT',
          user_id: 'u3',
          club_id: club.id,
          court_id: '3',
          slot_id: 's3',
          start_at: `${today}T18:00:00`,
          end_at: `${today}T19:30:00`,
          status: 'PENDING_PAYMENT',
          price_total: 3000,
          currency: 'EUR',
          created_at: '',
          updated_at: '',
          customer_name: 'Open Game (2/4)',
          customer_phone: '+34611111111',
          booking_source: 'PENDING',
        },
        {
          id: 'b4',
          type: 'PRIVATE',
          user_id: 'u4',
          club_id: club.id,
          court_id: '1',
          slot_id: 's4',
          start_at: `${today}T16:00:00`,
          end_at: `${today}T17:30:00`,
          status: 'CONFIRMED',
          price_total: 3000,
          currency: 'EUR',
          created_at: '',
          updated_at: '',
          customer_name: 'Alex Johnson',
          customer_phone: '+34622222222',
          booking_source: 'ONLINE',
          payment_status: 'PARTIAL',
          notes: 'Needs racket rental',
        },
      ]);
    }
  };

  const handleSlotClick = (courtId: string, time: string, duration?: number) => {
    setSelectedCourtId(courtId);
    setSelectedTime(time);
    setSelectedDuration(duration || slotDurations[0] || 90);
    setSidebarOpen(true);
  };

  const handleBookingClick = (booking: CalendarBooking) => {
    setSelectedBooking(booking);
  };

  const handleCreateBooking = async (data: {
    court_id: string;
    start_at: string;
    duration_minutes: number;
    customer_name: string;
    customer_phone: string;
    notes?: string;
  }) => {
    if (!club) return;

    try {
      await createManualBooking(club.id, data);
      await loadBookings(); // Refresh bookings
    } catch (error) {
      // For demo, add to local state
      const endTime = new Date(data.start_at);
      endTime.setMinutes(endTime.getMinutes() + data.duration_minutes);

      const newBooking: CalendarBooking = {
        id: `b${Date.now()}`,
        type: 'PRIVATE',
        user_id: 'manual',
        club_id: club.id,
        court_id: data.court_id,
        slot_id: `s${Date.now()}`,
        start_at: data.start_at,
        end_at: endTime.toISOString(),
        status: 'CONFIRMED',
        price_total: 0,
        currency: 'EUR',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        customer_name: data.customer_name,
        customer_phone: data.customer_phone,
        booking_source: 'MANUAL',
        notes: data.notes,
      };

      setBookings((prev) => [...prev, newBooking]);
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    try {
      await cancelBooking(bookingId);
      await loadBookings();
    } catch (error) {
      // For demo, remove from local state
      setBookings((prev) => prev.filter((b) => b.id !== bookingId));
    }
  };

  const handleMoveBooking = async (bookingId: string, newCourtId: string, newTime: string) => {
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking) return;

    // Calculate booking duration
    const bookingStart = new Date(booking.start_at);
    const bookingEnd = new Date(booking.end_at);
    const bookingDuration = (bookingEnd.getTime() - bookingStart.getTime()) / (1000 * 60);

    // Check if the target slot is already booked
    const targetBookings = bookings.filter((b) => b.court_id === newCourtId && b.id !== bookingId);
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
      alert('Cannot move booking: time slot is already occupied');
      return;
    }

    const dateStr = date.toISOString().split('T')[0];
    const newStartAt = `${dateStr}T${newTime}:00`;

    try {
      await updateBooking(bookingId, {
        court_id: newCourtId,
        start_at: newStartAt,
      });
      await loadBookings();
    } catch (error) {
      // For demo, update local state
      const newEndTime = new Date(newStartAt);
      newEndTime.setMinutes(newEndTime.getMinutes() + bookingDuration);

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                court_id: newCourtId,
                start_at: newStartAt,
                end_at: newEndTime.toISOString(),
              }
            : b
        )
      );
    }
  };

  const getCourtName = (courtId: string) => {
    return courts.find((c) => c.id === courtId)?.name || 'Unknown Court';
  };

  return (
    <div className="h-full flex flex-col">
      <Header title="Calendar" />

      <div className="flex-1 p-6 flex flex-col">
        {/* Toolbar */}
        <div className="flex items-center justify-between mb-4">
          <DatePicker date={date} onDateChange={handleDateChange} />
          <Button
            onClick={() => {
              setSelectedCourtId(null);
              setSelectedTime(`${startHour.toString().padStart(2, '0')}:00`);
              setSidebarOpen(true);
            }}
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
            courts={courts}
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
        courts={courts}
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
      />
    </div>
  );
}
