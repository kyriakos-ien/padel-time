import { generateTimeOptions, isTimeSlotBooked } from './booking';
import type { CalendarBooking } from '../types';

describe('generateTimeOptions', () => {
  it('generates slots in 30-min increments', () => {
    const options = generateTimeOptions(9, 11);
    expect(options).toEqual([
      { value: '09:00', label: '09:00' },
      { value: '09:30', label: '09:30' },
      { value: '10:00', label: '10:00' },
      { value: '10:30', label: '10:30' },
    ]);
  });

  it('returns empty array when start equals end', () => {
    expect(generateTimeOptions(9, 9)).toEqual([]);
  });

  it('returns empty array when start exceeds end', () => {
    expect(generateTimeOptions(12, 9)).toEqual([]);
  });

  it('generates correct count for full day', () => {
    const options = generateTimeOptions(9, 23);
    // 14 hours * 2 slots per hour = 28
    expect(options).toHaveLength(28);
  });

  it('pads single-digit hours with leading zero', () => {
    const options = generateTimeOptions(7, 8);
    expect(options[0].value).toBe('07:00');
    expect(options[1].value).toBe('07:30');
  });

  it('handles double-digit hours correctly', () => {
    const options = generateTimeOptions(20, 22);
    expect(options[0].value).toBe('20:00');
    expect(options[3].value).toBe('21:30');
  });

  it('first slot starts at startHour:00', () => {
    const options = generateTimeOptions(14, 16);
    expect(options[0]).toEqual({ value: '14:00', label: '14:00' });
  });

  it('last slot is endHour-1:30', () => {
    const options = generateTimeOptions(9, 11);
    expect(options[options.length - 1]).toEqual({ value: '10:30', label: '10:30' });
  });
});

describe('isTimeSlotBooked', () => {
  // Use noon local time so toISOString() date part stays on the same day regardless of timezone
  const selectedDate = new Date(2026, 1, 5, 12, 0, 0);

  const makeBooking = (
    courtId: string,
    startAt: string,
    endAt: string,
    status: 'CONFIRMED' | 'PENDING_PAYMENT' | 'CANCELLED' = 'CONFIRMED'
  ): CalendarBooking => ({
    id: 'b1',
    type: 'PRIVATE',
    user_id: 'u1',
    club_id: 'c1',
    court_id: courtId,
    slot_id: 's1',
    start_at: startAt,
    end_at: endAt,
    status,
    price_total: 3000,
    currency: 'EUR',
    created_at: '2026-02-01T00:00:00Z',
    updated_at: '2026-02-01T00:00:00Z',
    customer_name: 'Test User',
    booking_source: 'MANUAL',
    players_count: 4,
    checked_in_at: null,
    reminder_sent_at: null,
  });

  // Booking timestamps use local time strings (no Z suffix) so that
  // getHours() returns the expected local hour and toISOString() date
  // matches selectedDate regardless of timezone offset.

  it('returns false when courtId is empty', () => {
    expect(isTimeSlotBooked('10:00', 90, '', [], selectedDate)).toBe(false);
  });

  it('returns false when no bookings exist', () => {
    expect(isTimeSlotBooked('10:00', 90, 'court1', [], selectedDate)).toBe(false);
  });

  it('detects exact overlap', () => {
    const bookings = [makeBooking('court1', '2026-02-05T10:00:00', '2026-02-05T11:30:00')];
    expect(isTimeSlotBooked('10:00', 90, 'court1', bookings, selectedDate)).toBe(true);
  });

  it('detects partial overlap at start', () => {
    const bookings = [makeBooking('court1', '2026-02-05T09:00:00', '2026-02-05T10:30:00')];
    // Slot 10:00-11:30 overlaps with booking 09:00-10:30
    expect(isTimeSlotBooked('10:00', 90, 'court1', bookings, selectedDate)).toBe(true);
  });

  it('detects partial overlap at end', () => {
    const bookings = [makeBooking('court1', '2026-02-05T11:00:00', '2026-02-05T12:30:00')];
    // Slot 10:00-11:30 overlaps with booking 11:00-12:30
    expect(isTimeSlotBooked('10:00', 90, 'court1', bookings, selectedDate)).toBe(true);
  });

  it('returns false for adjacent (non-overlapping) booking', () => {
    const bookings = [makeBooking('court1', '2026-02-05T11:30:00', '2026-02-05T13:00:00')];
    // Slot 10:00-11:30 is adjacent to booking 11:30-13:00, no overlap
    expect(isTimeSlotBooked('10:00', 90, 'court1', bookings, selectedDate)).toBe(false);
  });

  it('ignores bookings on different courts', () => {
    const bookings = [makeBooking('court2', '2026-02-05T10:00:00', '2026-02-05T11:30:00')];
    expect(isTimeSlotBooked('10:00', 90, 'court1', bookings, selectedDate)).toBe(false);
  });

  it('ignores cancelled bookings', () => {
    const bookings = [makeBooking('court1', '2026-02-05T10:00:00', '2026-02-05T11:30:00', 'CANCELLED')];
    expect(isTimeSlotBooked('10:00', 90, 'court1', bookings, selectedDate)).toBe(false);
  });

  it('considers PENDING_PAYMENT bookings as booked', () => {
    const bookings = [makeBooking('court1', '2026-02-05T10:00:00', '2026-02-05T11:30:00', 'PENDING_PAYMENT')];
    expect(isTimeSlotBooked('10:00', 90, 'court1', bookings, selectedDate)).toBe(true);
  });

  it('ignores bookings on different dates', () => {
    const bookings = [makeBooking('court1', '2026-02-06T10:00:00', '2026-02-06T11:30:00')];
    expect(isTimeSlotBooked('10:00', 90, 'court1', bookings, selectedDate)).toBe(false);
  });
});
