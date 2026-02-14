import { format, addDays, subDays, startOfDay, endOfDay, parseISO } from 'date-fns';

export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'yyyy-MM-dd');
}

export function formatDisplayDate(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'EEEE, MMMM d, yyyy');
}

export function formatTime(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'HH:mm');
}

export function formatShortDate(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'MMM d');
}

export function formatMediumDate(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'MMM d, yyyy');
}

export function getNextDay(date: Date): Date {
  return addDays(date, 1);
}

export function getPrevDay(date: Date): Date {
  return subDays(date, 1);
}

export function getDayStart(date: Date): Date {
  return startOfDay(date);
}

export function getDayEnd(date: Date): Date {
  return endOfDay(date);
}

export function generateTimeSlots(startHour = 9, endHour = 23): { time: string; minutes: number }[] {
  const slots: { time: string; minutes: number }[] = [];
  for (let hour = startHour; hour < endHour; hour++) {
    for (let min = 0; min < 60; min += 30) {
      slots.push({
        time: `${hour.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}`,
        minutes: hour * 60 + min,
      });
    }
  }
  return slots;
}

export function getSlotPosition(
  startAt: Date | string,
  slotDurationMinutes = 90,
  rowHeight = 48,
  gridStartHour = 9
): { top: number; height: number } {
  const d = typeof startAt === 'string' ? parseISO(startAt) : startAt;
  const startMinutes = d.getHours() * 60 + d.getMinutes();
  const gridStart = gridStartHour * 60;

  const top = ((startMinutes - gridStart) / 30) * rowHeight;
  const height = (slotDurationMinutes / 30) * rowHeight;

  return { top, height };
}

export function parseTimeToHour(time: string): number {
  const [hours] = time.split(':').map(Number);
  return hours;
}
