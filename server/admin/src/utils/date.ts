import { format, addDays, subDays, startOfDay, endOfDay, parseISO } from 'date-fns';

// ============================================
// Timezone-aware helpers (Intl.DateTimeFormat)
// ============================================

/**
 * Extract hours and minutes from a date in a specific IANA timezone.
 * Falls back to local time if timezone is not provided.
 */
export function getTimeInTimezone(date: Date | string, timezone?: string): { hours: number; minutes: number } {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (!timezone) {
    return { hours: d.getHours(), minutes: d.getMinutes() };
  }
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  }).formatToParts(d);
  const hours = parseInt(parts.find((p) => p.type === 'hour')?.value ?? '0', 10);
  const minutes = parseInt(parts.find((p) => p.type === 'minute')?.value ?? '0', 10);
  // Intl hour12:false can return 24 for midnight — normalize to 0
  return { hours: hours === 24 ? 0 : hours, minutes };
}

/**
 * Get the UTC offset string (e.g. "+02:00") for a given IANA timezone at a specific point in time.
 * DST-aware: the offset depends on the reference date.
 */
export function getTimezoneOffsetFor(timezone: string, refDate?: Date): string {
  const d = refDate ?? new Date();
  // Build two formatted strings: one in UTC and one in the target timezone
  const utcParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const tzParts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  }).formatToParts(d);

  const toNum = (parts: Intl.DateTimeFormatPart[], type: string) =>
    parseInt(parts.find((p) => p.type === type)?.value ?? '0', 10);

  // Calculate difference in minutes between target timezone and UTC
  const utcDate = new Date(Date.UTC(
    toNum(utcParts, 'year'), toNum(utcParts, 'month') - 1, toNum(utcParts, 'day'),
    toNum(utcParts, 'hour') === 24 ? 0 : toNum(utcParts, 'hour'), toNum(utcParts, 'minute'), toNum(utcParts, 'second'),
  ));
  const tzDate = new Date(Date.UTC(
    toNum(tzParts, 'year'), toNum(tzParts, 'month') - 1, toNum(tzParts, 'day'),
    toNum(tzParts, 'hour') === 24 ? 0 : toNum(tzParts, 'hour'), toNum(tzParts, 'minute'), toNum(tzParts, 'second'),
  ));

  const diffMinutes = Math.round((tzDate.getTime() - utcDate.getTime()) / 60000);
  const sign = diffMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(diffMinutes);
  const h = Math.floor(abs / 60).toString().padStart(2, '0');
  const m = (abs % 60).toString().padStart(2, '0');
  return `${sign}${h}:${m}`;
}

/**
 * Format a date as "YYYY-MM-DD" in a specific IANA timezone.
 * Falls back to local formatting if timezone is not provided.
 */
export function formatDateInTimezone(date: Date | string, timezone?: string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (!timezone) return formatDate(d);
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
  const y = parts.find((p) => p.type === 'year')?.value;
  const mo = parts.find((p) => p.type === 'month')?.value;
  const da = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${mo}-${da}`;
}

/**
 * Format a date as "HH:mm" in a specific IANA timezone.
 * Falls back to local formatting if timezone is not provided.
 */
export function formatTimeInTimezone(date: Date | string, timezone?: string): string {
  if (!timezone) return formatTime(date);
  const d = typeof date === 'string' ? new Date(date) : date;
  const { hours, minutes } = getTimeInTimezone(d, timezone);
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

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
  gridStartHour = 9,
  timezone?: string
): { top: number; height: number } {
  const d = typeof startAt === 'string' ? new Date(startAt) : startAt;
  const { hours, minutes } = getTimeInTimezone(d, timezone);
  const startMinutes = hours * 60 + minutes;
  const gridStart = gridStartHour * 60;

  const top = ((startMinutes - gridStart) / 30) * rowHeight;
  const height = (slotDurationMinutes / 30) * rowHeight;

  return { top, height };
}

export function parseTimeToHour(time: string): number {
  const [hours] = time.split(':').map(Number);
  return hours;
}

/**
 * Returns the browser's timezone offset as a string like "+02:00" or "-05:00".
 * Used to send timezone-aware datetimes to the backend so times are stored correctly.
 */
export function getTimezoneOffsetString(): string {
  const offset = new Date().getTimezoneOffset(); // e.g., -120 for UTC+2
  const sign = offset <= 0 ? '+' : '-';
  const abs = Math.abs(offset);
  const hours = Math.floor(abs / 60).toString().padStart(2, '0');
  const minutes = (abs % 60).toString().padStart(2, '0');
  return `${sign}${hours}:${minutes}`;
}

/**
 * Build a timezone-aware ISO datetime string from a local date and time.
 * e.g., buildLocalISO(date, "14:30") → "2025-03-07T14:30:00+02:00"
 * When a club timezone is provided, uses the club's UTC offset instead of the browser's.
 * Note: The date portion always uses browser-local formatting because the Date object
 * represents the admin's calendar selection (a conceptual date, not a timestamp).
 */
export function buildLocalISO(date: Date, time: string, timezone?: string): string {
  const dateStr = formatDate(date);
  const offset = timezone ? getTimezoneOffsetFor(timezone, date) : getTimezoneOffsetString();
  return `${dateStr}T${time}:00${offset}`;
}
