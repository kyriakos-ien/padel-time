import {
  formatDate,
  formatDisplayDate,
  formatShortDate,
  formatMediumDate,
  generateTimeSlots,
  getSlotPosition,
  parseTimeToHour,
} from './date';

describe('formatDate', () => {
  it('formats a Date object to yyyy-MM-dd', () => {
    expect(formatDate(new Date(2026, 1, 5))).toBe('2026-02-05');
  });

  it('formats an ISO string to yyyy-MM-dd', () => {
    expect(formatDate('2026-02-05T10:30:00')).toBe('2026-02-05');
  });

  it('handles single-digit months with leading zero', () => {
    expect(formatDate(new Date(2026, 0, 1))).toBe('2026-01-01');
  });
});

describe('formatDisplayDate', () => {
  it('formats date as "EEEE, MMMM d, yyyy"', () => {
    // Feb 5, 2026 is a Thursday
    const result = formatDisplayDate(new Date(2026, 1, 5));
    expect(result).toBe('Thursday, February 5, 2026');
  });
});

describe('formatShortDate', () => {
  it('formats date as "MMM d"', () => {
    expect(formatShortDate(new Date(2026, 1, 5))).toBe('Feb 5');
  });
});

describe('formatMediumDate', () => {
  it('formats date as "MMM d, yyyy"', () => {
    expect(formatMediumDate(new Date(2026, 1, 5))).toBe('Feb 5, 2026');
  });

  it('accepts ISO string input', () => {
    expect(formatMediumDate('2026-12-25')).toBe('Dec 25, 2026');
  });
});

describe('generateTimeSlots', () => {
  it('generates slots with default params (9-23)', () => {
    const slots = generateTimeSlots();
    expect(slots[0]).toEqual({ time: '09:00', minutes: 540 });
    expect(slots).toHaveLength(28); // 14 hours * 2
  });

  it('generates slots with custom range', () => {
    const slots = generateTimeSlots(10, 12);
    expect(slots).toHaveLength(4);
    expect(slots[0].time).toBe('10:00');
    expect(slots[3].time).toBe('11:30');
  });

  it('returns empty array when start equals end', () => {
    expect(generateTimeSlots(9, 9)).toEqual([]);
  });

  it('calculates minutes correctly', () => {
    const slots = generateTimeSlots(10, 11);
    expect(slots[0].minutes).toBe(600); // 10*60
    expect(slots[1].minutes).toBe(630); // 10*60+30
  });

  it('pads single-digit hours', () => {
    const slots = generateTimeSlots(7, 8);
    expect(slots[0].time).toBe('07:00');
  });
});

describe('getSlotPosition', () => {
  it('calculates position for slot at grid start', () => {
    const result = getSlotPosition(new Date(2026, 1, 5, 9, 0), 90, 48, 9);
    expect(result.top).toBe(0);
    expect(result.height).toBe(144); // 90/30 * 48
  });

  it('calculates position for slot offset from grid start', () => {
    const result = getSlotPosition(new Date(2026, 1, 5, 10, 0), 90, 48, 9);
    // (600 - 540) / 30 * 48 = 2 * 48 = 96
    expect(result.top).toBe(96);
  });

  it('handles string input for startAt', () => {
    const result = getSlotPosition('2026-02-05T09:00:00', 90, 48, 9);
    expect(result.top).toBe(0);
    expect(result.height).toBe(144);
  });

  it('handles 30-minute offsets', () => {
    const result = getSlotPosition(new Date(2026, 1, 5, 9, 30), 60, 48, 9);
    // (570 - 540) / 30 * 48 = 1 * 48 = 48
    expect(result.top).toBe(48);
    // 60/30 * 48 = 96
    expect(result.height).toBe(96);
  });

  it('uses default values correctly', () => {
    const result = getSlotPosition(new Date(2026, 1, 5, 9, 0));
    // Defaults: duration=90, rowHeight=48, gridStart=9
    expect(result.top).toBe(0);
    expect(result.height).toBe(144);
  });
});

describe('parseTimeToHour', () => {
  it('parses "09:00" to 9', () => {
    expect(parseTimeToHour('09:00')).toBe(9);
  });

  it('parses "23:30" to 23', () => {
    expect(parseTimeToHour('23:30')).toBe(23);
  });

  it('parses "00:00" to 0', () => {
    expect(parseTimeToHour('00:00')).toBe(0);
  });
});
