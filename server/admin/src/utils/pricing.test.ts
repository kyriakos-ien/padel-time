import { createDefaultPeriods, validateDayCoverage, checkOverlaps } from './pricing';
import type { TimeRange } from './pricing';
import type { OperatingHours } from '../types';

describe('createDefaultPeriods', () => {
  it('returns single period for <=4 hour range', () => {
    const result = createDefaultPeriods(9, 12);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      start_time: '09:00:00',
      end_time: '12:00:00',
      price: 30,
    });
  });

  it('returns single period for exactly 4 hours', () => {
    const result = createDefaultPeriods(10, 14);
    expect(result).toHaveLength(1);
    expect(result[0].price).toBe(30);
  });

  it('returns two periods for 5-8 hour range', () => {
    const result = createDefaultPeriods(9, 15); // 6 hours
    expect(result).toHaveLength(2);
    expect(result[0].price).toBe(25);
    expect(result[1].price).toBe(35);
    // Mid-point: 9 + floor(6/2) = 12
    expect(result[0].end_time).toBe('12:00:00');
    expect(result[1].start_time).toBe('12:00:00');
  });

  it('returns two periods for exactly 8 hours', () => {
    const result = createDefaultPeriods(8, 16);
    expect(result).toHaveLength(2);
    // Mid-point: 8 + floor(8/2) = 12
    expect(result[0].end_time).toBe('12:00:00');
  });

  it('returns three periods for >8 hour range', () => {
    const result = createDefaultPeriods(8, 23); // 15 hours
    expect(result).toHaveLength(3);
    expect(result[0].price).toBe(20); // morning
    expect(result[1].price).toBe(30); // afternoon
    expect(result[2].price).toBe(40); // evening
  });

  it('covers full range with no gaps for long days', () => {
    const result = createDefaultPeriods(7, 23);
    expect(result[0].start_time).toBe('07:00:00');
    expect(result[result.length - 1].end_time).toBe('23:00:00');

    // Check continuity
    for (let i = 0; i < result.length - 1; i++) {
      expect(result[i].end_time).toBe(result[i + 1].start_time);
    }
  });

  it('handles edge case where open and close are very close for long-day branch', () => {
    const result = createDefaultPeriods(6, 23);
    expect(result.length).toBeGreaterThanOrEqual(1);
    expect(result[0].start_time).toBe('06:00:00');
    expect(result[result.length - 1].end_time).toBe('23:00:00');
  });

  it('pads single-digit hours with leading zeros', () => {
    const result = createDefaultPeriods(7, 9); // 2 hours
    expect(result[0].start_time).toBe('07:00:00');
    expect(result[0].end_time).toBe('09:00:00');
  });

  it('handles double-digit hours correctly', () => {
    const result = createDefaultPeriods(10, 22);
    for (const period of result) {
      expect(period.start_time).toMatch(/^\d{2}:\d{2}:\d{2}$/);
      expect(period.end_time).toMatch(/^\d{2}:\d{2}:\d{2}$/);
    }
  });
});

describe('validateDayCoverage', () => {
  const hours: OperatingHours[] = [
    { weekday: 1, open_time: '09:00', close_time: '22:00', is_closed: false },
    { weekday: 0, open_time: '10:00', close_time: '18:00', is_closed: false },
    { weekday: 6, open_time: '09:00', close_time: '22:00', is_closed: true },
  ];

  it('returns covered for closed days', () => {
    const result = validateDayCoverage(6, [], hours);
    expect(result).toEqual({ covered: true, gaps: [] });
  });

  it('returns covered for days not in hours array', () => {
    const result = validateDayCoverage(5, [], hours);
    expect(result).toEqual({ covered: true, gaps: [] });
  });

  it('reports gap when no ranges provided for open day', () => {
    const result = validateDayCoverage(1, [], hours);
    expect(result.covered).toBe(false);
    expect(result.gaps).toEqual(['9:00 - 22:00']);
  });

  it('returns covered when ranges fully cover operating hours', () => {
    const ranges: TimeRange[] = [
      { start_time: '09:00:00', end_time: '14:00:00', price: 20 },
      { start_time: '14:00:00', end_time: '22:00:00', price: 30 },
    ];
    const result = validateDayCoverage(1, ranges, hours);
    expect(result.covered).toBe(true);
    expect(result.gaps).toEqual([]);
  });

  it('detects gap at the beginning', () => {
    const ranges: TimeRange[] = [
      { start_time: '11:00:00', end_time: '22:00:00', price: 30 },
    ];
    const result = validateDayCoverage(1, ranges, hours);
    expect(result.covered).toBe(false);
    expect(result.gaps).toContain('9:00 - 11:00');
  });

  it('detects gap at the end', () => {
    const ranges: TimeRange[] = [
      { start_time: '09:00:00', end_time: '18:00:00', price: 30 },
    ];
    const result = validateDayCoverage(1, ranges, hours);
    expect(result.covered).toBe(false);
    expect(result.gaps).toContain('18:00 - 22:00');
  });

  it('detects gap in the middle', () => {
    const ranges: TimeRange[] = [
      { start_time: '09:00:00', end_time: '12:00:00', price: 20 },
      { start_time: '16:00:00', end_time: '22:00:00', price: 40 },
    ];
    const result = validateDayCoverage(1, ranges, hours);
    expect(result.covered).toBe(false);
    expect(result.gaps).toContain('12:00 - 16:00');
  });

  it('handles unsorted ranges correctly', () => {
    const ranges: TimeRange[] = [
      { start_time: '14:00:00', end_time: '22:00:00', price: 30 },
      { start_time: '09:00:00', end_time: '14:00:00', price: 20 },
    ];
    const result = validateDayCoverage(1, ranges, hours);
    expect(result.covered).toBe(true);
  });
});

describe('checkOverlaps', () => {
  it('returns empty array for single range', () => {
    expect(checkOverlaps([{ start_time: '09:00:00', end_time: '12:00:00', price: 20 }])).toEqual([]);
  });

  it('returns empty array for empty ranges', () => {
    expect(checkOverlaps([])).toEqual([]);
  });

  it('returns empty for non-overlapping ranges', () => {
    const ranges: TimeRange[] = [
      { start_time: '09:00:00', end_time: '12:00:00', price: 20 },
      { start_time: '12:00:00', end_time: '18:00:00', price: 30 },
    ];
    expect(checkOverlaps(ranges)).toEqual([]);
  });

  it('detects overlapping ranges', () => {
    const ranges: TimeRange[] = [
      { start_time: '09:00:00', end_time: '14:00:00', price: 20 },
      { start_time: '12:00:00', end_time: '18:00:00', price: 30 },
    ];
    const overlaps = checkOverlaps(ranges);
    expect(overlaps).toHaveLength(1);
    expect(overlaps[0]).toContain('overlaps with');
  });

  it('handles unsorted ranges', () => {
    const ranges: TimeRange[] = [
      { start_time: '12:00:00', end_time: '18:00:00', price: 30 },
      { start_time: '09:00:00', end_time: '14:00:00', price: 20 },
    ];
    const overlaps = checkOverlaps(ranges);
    expect(overlaps).toHaveLength(1);
  });

  it('detects multiple overlaps', () => {
    const ranges: TimeRange[] = [
      { start_time: '09:00:00', end_time: '13:00:00', price: 20 },
      { start_time: '12:00:00', end_time: '17:00:00', price: 30 },
      { start_time: '16:00:00', end_time: '22:00:00', price: 40 },
    ];
    const overlaps = checkOverlaps(ranges);
    expect(overlaps).toHaveLength(2);
  });

  it('does not flag adjacent (touching) ranges as overlapping', () => {
    const ranges: TimeRange[] = [
      { start_time: '09:00:00', end_time: '12:00:00', price: 20 },
      { start_time: '12:00:00', end_time: '15:00:00', price: 30 },
      { start_time: '15:00:00', end_time: '22:00:00', price: 40 },
    ];
    expect(checkOverlaps(ranges)).toEqual([]);
  });
});
