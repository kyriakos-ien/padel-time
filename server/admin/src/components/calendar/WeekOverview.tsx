import { useMemo } from 'react';
import { format, addDays, startOfWeek, isSameDay } from 'date-fns';
import { cn } from '../../utils/cn';
import { getTimeInTimezone, formatDateInTimezone } from '../../utils/date';
import type { CalendarBooking, Court, ClubOpenHours } from '../../types';

interface WeekOverviewProps {
  date: Date;
  bookings: CalendarBooking[];
  courts: Court[];
  operatingHours: ClubOpenHours[];
  slotMinutes: number;
  timezone?: string;
  onCellClick: (date: Date, time: string) => void;
  isLoading?: boolean;
}

export default function WeekOverview({
  date,
  bookings,
  courts,
  operatingHours,
  slotMinutes,
  timezone,
  onCellClick,
  isLoading,
}: WeekOverviewProps) {
  // Get the 7 days of the week (Mon–Sun)
  const weekDays = useMemo(() => {
    const monday = startOfWeek(date, { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  }, [date]);

  // Get the global time range across all operating days
  const { startHour, endHour } = useMemo(() => {
    let minOpen = 23;
    let maxClose = 9;
    for (const oh of operatingHours) {
      const open = parseInt(oh.open_time.split(':')[0], 10);
      const close = parseInt(oh.close_time.split(':')[0], 10);
      if (open < minOpen) minOpen = open;
      if (close > maxClose) maxClose = close;
    }
    return { startHour: operatingHours.length ? minOpen : 9, endHour: operatingHours.length ? maxClose : 23 };
  }, [operatingHours]);

  // Generate time slot rows based on slot duration
  const timeSlots = useMemo(() => {
    const slots: { label: string; hour: number; minute: number }[] = [];
    for (let min = startHour * 60; min < endHour * 60; min += slotMinutes) {
      const h = Math.floor(min / 60);
      const m = min % 60;
      slots.push({
        label: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
        hour: h,
        minute: m,
      });
    }
    return slots;
  }, [startHour, endHour, slotMinutes]);

  // Build a lookup: dateStr -> array of bookings
  const bookingsByDate = useMemo(() => {
    const map: Record<string, CalendarBooking[]> = {};
    for (const b of bookings) {
      if (b.status === 'CANCELLED' || b.status === 'REFUNDED' || b.status === 'EXPIRED') continue;
      const dateStr = timezone
        ? formatDateInTimezone(new Date(b.start_at), timezone)
        : format(new Date(b.start_at), 'yyyy-MM-dd');
      if (!map[dateStr]) map[dateStr] = [];
      map[dateStr].push(b);
    }
    return map;
  }, [bookings, timezone]);

  // For each day, get operating hours
  const dayHoursMap = useMemo(() => {
    const map: Record<number, ClubOpenHours | undefined> = {};
    for (const d of weekDays) {
      map[d.getDay()] = operatingHours.find(oh => oh.weekday === d.getDay());
    }
    return map;
  }, [weekDays, operatingHours]);

  const totalCourts = courts.length;
  const today = new Date();

  // Compute availability for a specific cell
  const getAvailability = (day: Date, slotHour: number, slotMinute: number): { free: number; closed: boolean } => {
    const weekday = day.getDay();
    const oh = dayHoursMap[weekday];
    if (!oh) return { free: 0, closed: true };

    const openMinutes = parseInt(oh.open_time.split(':')[0], 10) * 60 + parseInt(oh.open_time.split(':')[1], 10);
    const closeMinutes = parseInt(oh.close_time.split(':')[0], 10) * 60 + parseInt(oh.close_time.split(':')[1], 10);
    const slotStart = slotHour * 60 + slotMinute;
    const slotEnd = slotStart + slotMinutes;

    if (slotStart < openMinutes || slotEnd > closeMinutes) {
      return { free: 0, closed: true };
    }

    const dateStr = format(day, 'yyyy-MM-dd');
    const dayBookings = bookingsByDate[dateStr] || [];

    let booked = 0;
    for (const court of courts) {
      const hasBooking = dayBookings.some((b) => {
        if (b.court_id !== court.id) return false;
        const bStart = getTimeInTimezone(new Date(b.start_at), timezone);
        const bEnd = getTimeInTimezone(new Date(b.end_at), timezone);
        const bStartMin = bStart.hours * 60 + bStart.minutes;
        const bEndMin = bEnd.hours * 60 + bEnd.minutes;
        return slotStart < bEndMin && slotEnd > bStartMin;
      });
      if (hasBooking) booked++;
    }

    return { free: totalCourts - booked, closed: false };
  };

  const getCellColor = (free: number, closed: boolean): string => {
    if (closed) return 'bg-gray-50 text-gray-300';
    if (free === 0) return 'bg-red-50 text-red-600';
    if (free === totalCourts) return 'bg-green-50 text-green-700';
    if (free <= Math.ceil(totalCourts / 3)) return 'bg-orange-50 text-orange-600';
    return 'bg-emerald-50 text-emerald-600';
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white rounded-lg border border-border">
        <div className="text-text-secondary">Loading week view...</div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto bg-white rounded-lg border border-border">
      <table className="w-full border-collapse min-w-[600px]">
        <thead className="sticky top-0 z-10 bg-white">
          <tr>
            <th className="px-3 py-3 text-left text-xs font-medium text-text-tertiary border-b border-r border-border w-16">
              Time
            </th>
            {weekDays.map((day) => {
              const isSelected = isSameDay(day, date);
              const isToday = isSameDay(day, today);
              const oh = dayHoursMap[day.getDay()];
              return (
                <th
                  key={day.toISOString()}
                  className={cn(
                    'px-2 py-3 text-center text-xs font-medium border-b border-border',
                    isSelected && 'bg-primary/5',
                    isToday && 'text-primary',
                    !isToday && 'text-text-secondary'
                  )}
                >
                  <div className="font-semibold">{format(day, 'EEE')}</div>
                  <div className={cn('text-lg', isToday && 'font-bold')}>{format(day, 'd')}</div>
                  {!oh && <div className="text-[10px] text-text-tertiary mt-0.5">Closed</div>}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {timeSlots.map((slot) => (
            <tr key={slot.label} className="border-b border-border last:border-0">
              <td className="px-3 py-1.5 text-xs text-text-tertiary font-medium border-r border-border whitespace-nowrap">
                {slot.label}
              </td>
              {weekDays.map((day) => {
                const { free, closed } = getAvailability(day, slot.hour, slot.minute);
                const isSelected = isSameDay(day, date);
                return (
                  <td
                    key={day.toISOString()}
                    className={cn(
                      'px-1 py-1.5 text-center border-r border-border last:border-r-0',
                      isSelected && 'bg-primary/5'
                    )}
                  >
                    {closed ? (
                      <span className="text-[11px] text-gray-300">—</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onCellClick(day, slot.label)}
                        className={cn(
                          'w-full rounded px-1 py-1 text-xs font-medium transition-colors hover:ring-2 hover:ring-primary/30',
                          getCellColor(free, closed)
                        )}
                      >
                        {free}/{totalCourts}
                      </button>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
