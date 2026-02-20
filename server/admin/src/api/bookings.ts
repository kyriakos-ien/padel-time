import api from './client';
import type { CalendarBooking, DashboardStats, DashboardPeriod } from '../types';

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
  };
}

interface StatsResponse {
  stats: DashboardStats;
}

export async function getCalendarBookings(clubId: string, date: string): Promise<CalendarBooking[]> {
  const { data } = await api.get(`/club-owner/clubs/${clubId}/bookings`, {
    params: { from: date, to: date },
  });
  // Backend returns a plain array of BookingWithDetails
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
    customer_name: string;
    customer_phone?: string;
    notes?: string;
    players_count?: number;
  }
): Promise<void> {
  await api.post(`/club-owner/clubs/${clubId}/bookings`, booking);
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
