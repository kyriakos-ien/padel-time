import type { OnboardingHours } from '../../types';

// Days ordered Monday to Sunday
export const DAYS_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon, Tue, Wed, Thu, Fri, Sat, Sun
export const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAY_FULL_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export interface TimeRange {
  start_time: string;
  end_time: string;
  price: number;
}

export function createDefaultPeriods(openHour: number, closeHour: number): TimeRange[] {
  const totalHours = closeHour - openHour;

  if (totalHours <= 4) {
    return [{
      start_time: `${openHour.toString().padStart(2, '0')}:00:00`,
      end_time: `${closeHour.toString().padStart(2, '0')}:00:00`,
      price: 30
    }];
  }

  if (totalHours <= 8) {
    const midPoint = openHour + Math.floor(totalHours / 2);
    return [
      {
        start_time: `${openHour.toString().padStart(2, '0')}:00:00`,
        end_time: `${midPoint.toString().padStart(2, '0')}:00:00`,
        price: 25
      },
      {
        start_time: `${midPoint.toString().padStart(2, '0')}:00:00`,
        end_time: `${closeHour.toString().padStart(2, '0')}:00:00`,
        price: 35
      }
    ];
  }

  const morningEnd = Math.max(openHour + 3, Math.min(14, closeHour));
  const eveningStart = Math.min(Math.max(18, openHour + 6), closeHour);
  const afternoonStart = morningEnd;
  const afternoonEnd = eveningStart;

  const periods: TimeRange[] = [];

  if (openHour < morningEnd) {
    periods.push({
      start_time: `${openHour.toString().padStart(2, '0')}:00:00`,
      end_time: `${morningEnd.toString().padStart(2, '0')}:00:00`,
      price: 20
    });
  }

  if (afternoonStart < afternoonEnd) {
    periods.push({
      start_time: `${afternoonStart.toString().padStart(2, '0')}:00:00`,
      end_time: `${afternoonEnd.toString().padStart(2, '0')}:00:00`,
      price: 30
    });
  }

  if (eveningStart < closeHour) {
    periods.push({
      start_time: `${eveningStart.toString().padStart(2, '0')}:00:00`,
      end_time: `${closeHour.toString().padStart(2, '0')}:00:00`,
      price: 40
    });
  }

  return periods.length > 0 ? periods : [{
    start_time: `${openHour.toString().padStart(2, '0')}:00:00`,
    end_time: `${closeHour.toString().padStart(2, '0')}:00:00`,
    price: 30
  }];
}

export function isDayClosed(operatingHours: OnboardingHours[], weekday: number): boolean {
  const dayHours = operatingHours.find((h) => h.weekday === weekday);
  return !dayHours || dayHours.is_closed;
}

export function validateDayCoverage(
  operatingHours: OnboardingHours[],
  weekday: number,
  ranges: TimeRange[]
): { covered: boolean; gaps: string[] } {
  const dayHours = operatingHours.find((h) => h.weekday === weekday);
  if (!dayHours || dayHours.is_closed) return { covered: true, gaps: [] };

  const openHour = parseInt(dayHours.open_time.slice(0, 2));
  const closeHour = parseInt(dayHours.close_time.slice(0, 2));

  if (ranges.length === 0) {
    return { covered: false, gaps: [`${openHour}:00 - ${closeHour}:00`] };
  }

  const sortedRanges = [...ranges].sort((a, b) =>
    parseInt(a.start_time.slice(0, 2)) - parseInt(b.start_time.slice(0, 2))
  );

  const gaps: string[] = [];

  const firstStart = parseInt(sortedRanges[0].start_time.slice(0, 2));
  if (firstStart > openHour) {
    gaps.push(`${openHour}:00 - ${firstStart}:00`);
  }

  for (let i = 0; i < sortedRanges.length - 1; i++) {
    const currentEnd = parseInt(sortedRanges[i].end_time.slice(0, 2));
    const nextStart = parseInt(sortedRanges[i + 1].start_time.slice(0, 2));
    if (currentEnd < nextStart) {
      gaps.push(`${currentEnd}:00 - ${nextStart}:00`);
    }
  }

  const lastEnd = parseInt(sortedRanges[sortedRanges.length - 1].end_time.slice(0, 2));
  if (lastEnd < closeHour) {
    gaps.push(`${lastEnd}:00 - ${closeHour}:00`);
  }

  return { covered: gaps.length === 0, gaps };
}

export function checkOverlaps(ranges: TimeRange[]): string[] {
  if (ranges.length < 2) return [];

  const overlaps: string[] = [];
  const sortedRanges = [...ranges].sort((a, b) =>
    parseInt(a.start_time.slice(0, 2)) - parseInt(b.start_time.slice(0, 2))
  );

  for (let i = 0; i < sortedRanges.length - 1; i++) {
    const currentEnd = parseInt(sortedRanges[i].end_time.slice(0, 2));
    const nextStart = parseInt(sortedRanges[i + 1].start_time.slice(0, 2));

    if (currentEnd > nextStart) {
      overlaps.push(`${sortedRanges[i].start_time.slice(0, 5)}-${sortedRanges[i].end_time.slice(0, 5)} overlaps with ${sortedRanges[i + 1].start_time.slice(0, 5)}-${sortedRanges[i + 1].end_time.slice(0, 5)}`);
    }
  }

  return overlaps;
}

export function getUncoveredDays(
  operatingHours: OnboardingHours[],
  dayRanges: Record<number, TimeRange[]>
): { weekday: number; gaps: string[] }[] {
  const uncovered: { weekday: number; gaps: string[] }[] = [];
  for (let i = 0; i < 7; i++) {
    const { covered, gaps } = validateDayCoverage(operatingHours, i, dayRanges[i] || []);
    if (!covered) {
      uncovered.push({ weekday: i, gaps });
    }
  }
  return uncovered;
}

export function getDaysWithOverlaps(dayRanges: Record<number, TimeRange[]>): { weekday: number; overlaps: string[] }[] {
  const daysWithOverlaps: { weekday: number; overlaps: string[] }[] = [];
  for (let i = 0; i < 7; i++) {
    const overlaps = checkOverlaps(dayRanges[i] || []);
    if (overlaps.length > 0) {
      daysWithOverlaps.push({ weekday: i, overlaps });
    }
  }
  return daysWithOverlaps;
}
