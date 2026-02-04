import api from './client';
import type { CalendarBooking, DashboardStats } from '../types';

interface CalendarResponse {
  bookings: CalendarBooking[];
}

interface StatsResponse {
  stats: DashboardStats;
}

export async function getCalendarBookings(clubId: string, date: string): Promise<CalendarBooking[]> {
  const { data } = await api.get<CalendarResponse>(`/club-owner/clubs/${clubId}/bookings`, {
    params: { from: date, to: date },
  });
  return data.bookings || [];
}

export async function getDashboardStats(clubId: string): Promise<DashboardStats> {
  const { data } = await api.get<StatsResponse>(`/club-owner/clubs/${clubId}/stats`);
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
  }
): Promise<CalendarBooking> {
  const { data } = await api.post(`/club-owner/clubs/${clubId}/bookings`, booking);
  return data.booking;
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
): Promise<CalendarBooking> {
  const { data } = await api.patch(`/club-owner/bookings/${bookingId}`, updates);
  return data.booking;
}
