import api from './client';
import { getTimezoneOffsetFor } from '../utils/date';
import type { CalendarBooking, DashboardStats, DashboardPeriod, RecurrencePattern, RecurringBookingResult, BookingPlayer } from '../types';

interface BackendBooking {
  id: string;
  type: string;
  status: string;
  start_at: string;
  end_at: string;
  price_total: number;
  currency: string;
  created_at: string;
  players_count: number | null;
  checked_in_at: string | null;
  reminder_sent_at: string | null;
  court: { id: string; name: string };
  user: { id: string; first_name: string; last_name: string } | null;
  guest: { id: string; name: string; phone: string } | null;
  event_id?: string;
  series_id?: string;
  filled_count?: number;
  roster_names?: string[];
}

function mapBookingSource(type: string, status: string): 'MANUAL' | 'ONLINE' | 'PENDING' {
  if (type === 'MANUAL') return 'MANUAL';
  if (type === 'PUBLIC_EVENT' && (status === 'PENDING_PAYMENT' || status === 'CONFIRMED')) return 'PENDING';
  return 'ONLINE';
}

function mapBackendBooking(b: BackendBooking): CalendarBooking {
  const customerName =
    b.type === 'PUBLIC_EVENT'
      ? `Open Game (${b.event_id ? '' : '?/4'})`
      : b.user
        ? `${b.user.first_name} ${b.user.last_name}`
        : b.guest?.name || 'Unknown';

  return {
    id: b.id,
    type: b.type as CalendarBooking['type'],
    user_id: b.user?.id || '',
    club_id: '',
    court_id: b.court.id,
    slot_id: '',
    start_at: b.start_at,
    end_at: b.end_at,
    status: b.status as CalendarBooking['status'],
    price_total: b.price_total,
    currency: b.currency,
    players_count: b.players_count ?? 4,
    checked_in_at: b.checked_in_at,
    reminder_sent_at: b.reminder_sent_at,
    created_at: b.created_at,
    updated_at: b.created_at,
    customer_name: customerName,
    customer_phone: b.guest?.phone || '',
    booking_source: mapBookingSource(b.type, b.status),
    event_id: b.event_id,
    series_id: b.series_id,
    filled_count: b.filled_count,
    roster_names: b.roster_names,
  };
}

interface StatsResponse {
  stats: DashboardStats;
}

export async function getCalendarBookings(clubId: string, date: string, timezone?: string): Promise<CalendarBooking[]> {
  let from = date;
  let to = date;

  // When a club timezone is provided, send timezone-aware boundaries so
  // midnight-boundary bookings are correctly included/excluded.
  if (timezone) {
    const offset = getTimezoneOffsetFor(timezone, new Date(date + 'T12:00:00'));
    from = `${date}T00:00:00${offset}`;
    to = `${date}T23:59:59.999${offset}`;
  }

  const { data } = await api.get(`/club-owner/clubs/${clubId}/bookings`, {
    params: { from, to },
  });
  // Backend returns a plain array of BookingWithDetails
  const bookings: BackendBooking[] = Array.isArray(data) ? data : data.bookings || [];
  return bookings.map(mapBackendBooking);
}

export async function getWeekBookings(clubId: string, fromDate: string, toDate: string, timezone?: string): Promise<CalendarBooking[]> {
  let from = fromDate;
  let to = toDate;

  if (timezone) {
    const offset = getTimezoneOffsetFor(timezone, new Date(fromDate + 'T12:00:00'));
    from = `${fromDate}T00:00:00${offset}`;
    to = `${toDate}T23:59:59.999${offset}`;
  }

  const { data } = await api.get(`/club-owner/clubs/${clubId}/bookings`, {
    params: { from, to },
  });
  const bookings: BackendBooking[] = Array.isArray(data) ? data : data.bookings || [];
  return bookings.map(mapBackendBooking);
}

export async function getDashboardStats(clubId: string, period?: DashboardPeriod): Promise<DashboardStats> {
  const { data } = await api.get<StatsResponse>(`/club-owner/clubs/${clubId}/stats`, {
    params: period ? { period } : undefined,
  });
  return data.stats;
}

export async function createManualBooking(
  clubId: string,
  booking: {
    court_id: string;
    start_at: string;
    duration_minutes?: number;
    guest_id?: string;
    customer_name?: string;
    customer_phone?: string;
    notes?: string;
    players_count?: number;
    additional_players?: Array<{ name: string; phone: string }>;
  }
): Promise<{ id: string }> {
  const { data } = await api.post(`/club-owner/clubs/${clubId}/bookings`, booking);
  return data;
}

export async function cancelBooking(bookingId: string): Promise<void> {
  await api.patch(`/club-owner/bookings/${bookingId}`, { status: 'CANCELLED' });
}

export async function updateBooking(
  bookingId: string,
  updates: {
    court_id?: string;
    start_at?: string;
  }
): Promise<void> {
  await api.patch(`/club-owner/bookings/${bookingId}`, updates);
}

export async function checkInBooking(bookingId: string): Promise<{ checked_in: boolean }> {
  const { data } = await api.post(`/club-owner/bookings/${bookingId}/check-in`);
  return data;
}

export async function sendBookingReminder(bookingId: string): Promise<{ reminder_sent: boolean }> {
  const { data } = await api.post(`/club-owner/bookings/${bookingId}/send-reminder`);
  return data;
}

export interface CancellationAlert {
  id: string;
  start_at: string;
  end_at: string;
  customer_name: string | null;
  customer_phone: string | null;
  court_name: string | null;
  updated_at: string;
}

export async function getCancellationAlerts(clubId: string): Promise<CancellationAlert[]> {
  const { data } = await api.get(`/club-owner/clubs/${clubId}/cancellation-alerts`);
  return data.alerts || [];
}

export async function dismissCancellationAlert(clubId: string, bookingId: string): Promise<void> {
  await api.post(`/club-owner/clubs/${clubId}/bookings/${bookingId}/dismiss-alert`);
}

// Recurring bookings

export async function createRecurringBooking(
  clubId: string,
  data: {
    court_id: string;
    label: string;
    time: string;
    duration_minutes: number;
    start_date: string;
    recurrence: RecurrencePattern;
    guest_id?: string;
    customer_name?: string;
    customer_phone?: string;
    notes?: string;
    players_count?: number;
    skip_dates?: string[];
  }
): Promise<RecurringBookingResult> {
  const { data: result } = await api.post(`/club-owner/clubs/${clubId}/bookings/recurring`, data);
  return result;
}

export async function cancelBookingSeries(
  clubId: string,
  seriesId: string,
  scope: 'all' | 'future',
  fromDate?: string
): Promise<{ cancelled_count: number }> {
  const { data } = await api.post(`/club-owner/clubs/${clubId}/bookings/series/${seriesId}/cancel`, {
    scope,
    from_date: fromDate,
  });
  return data;
}

// Booking Players (Roster)

export async function getBookingPlayers(clubId: string, bookingId: string): Promise<BookingPlayer[]> {
  const { data } = await api.get(`/club-owner/clubs/${clubId}/bookings/${bookingId}/players`);
  return data;
}

export async function addPlayerToBooking(
  clubId: string,
  bookingId: string,
  playerData: { name: string; phone: string; email?: string; seat_number?: number }
): Promise<BookingPlayer> {
  const { data } = await api.post(`/club-owner/clubs/${clubId}/bookings/${bookingId}/players`, playerData);
  return data;
}

export async function removePlayerFromBooking(
  clubId: string,
  bookingId: string,
  seatNumber: number,
  action: 'empty' | 'reserve'
): Promise<void> {
  await api.delete(`/club-owner/clubs/${clubId}/bookings/${bookingId}/players/${seatNumber}`, {
    data: { action },
  });
}

export async function claimBookingSeats(
  clubId: string,
  bookingId: string,
  data: { name: string; phone: string; seat_count: number }
): Promise<BookingPlayer[]> {
  const { data: result } = await api.post(`/club-owner/clubs/${clubId}/bookings/${bookingId}/players/claim`, data);
  return result;
}
