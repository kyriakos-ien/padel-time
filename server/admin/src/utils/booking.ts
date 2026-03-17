import { formatDate, getTimeInTimezone, formatDateInTimezone } from './date';
import type { CalendarBooking } from '../types';

export function generateTimeOptions(startHour: number, endHour: number): { value: string; label: string }[] {
  const options: { value: string; label: string }[] = [];
  for (let hour = startHour; hour < endHour; hour++) {
    for (let min = 0; min < 60; min += 30) {
      const timeValue = `${hour.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}`;
      options.push({ value: timeValue, label: timeValue });
    }
  }
  return options;
}

export function isTimeSlotBooked(
  time: string,
  duration: number,
  courtId: string,
  bookings: CalendarBooking[],
  selectedDate: Date,
  timezone?: string
): boolean {
  if (!courtId) return false;

  // selectedDate is a conceptual calendar date (user clicked "March 7") stored in browser-local time.
  // Always use formatDate (browser-local) for it, not formatDateInTimezone (club tz),
  // because the browser and club may be in different timezones.
  const dateStr = formatDate(selectedDate);
  const [hours, minutes] = time.split(':').map(Number);
  const slotStartMinutes = hours * 60 + minutes;
  const slotEndMinutes = slotStartMinutes + duration;

  // Filter bookings for the selected court that are confirmed or pending
  const courtBookings = bookings.filter(
    (b) => b.court_id === courtId && (b.status === 'CONFIRMED' || b.status === 'PENDING_PAYMENT')
  );

  return courtBookings.some((booking) => {
    const bookingStart = new Date(booking.start_at);
    const bookingEnd = new Date(booking.end_at);

    // Booking timestamps are real UTC instants — convert to club timezone for date comparison
    const bookingDateStr = timezone ? formatDateInTimezone(bookingStart, timezone) : formatDate(bookingStart);
    if (bookingDateStr !== dateStr) return false;

    const bStart = getTimeInTimezone(bookingStart, timezone);
    const bEnd = getTimeInTimezone(bookingEnd, timezone);
    const bookingStartMinutes = bStart.hours * 60 + bStart.minutes;
    const bookingEndMinutes = bEnd.hours * 60 + bEnd.minutes;

    // Check for overlap: new slot would conflict if it starts before existing ends AND ends after existing starts
    return slotStartMinutes < bookingEndMinutes && slotEndMinutes > bookingStartMinutes;
  });
}
