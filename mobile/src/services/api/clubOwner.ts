import apiClient from './client';
import { BookingType, BookingStatus } from './types';

// ---- Response Types ----

export interface ClubOwnerClub {
    id: string;
    name: string;
    description: string | null;
    address: string;
    city: string;
    country: string;
    postal_code: string | null;
    timezone: string;
    phone: string | null;
    email: string | null;
    website: string | null;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface ClubOwnerCourt {
    id: string;
    club_id: string;
    name: string;
    type: 'INDOOR' | 'OUTDOOR';
    sport: 'PADEL' | 'TENNIS';
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface ClubOwnerBooking {
    id: string;
    type: BookingType;
    status: BookingStatus;
    start_at: string;
    end_at: string;
    price_total: number; // cents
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

export interface UpcomingBooking {
    id: string;
    start_at: string;
    end_at: string;
    type: string;
    court_name: string;
    customer_name: string;
}

export interface DashboardStats {
    bookings_today: number;
    bookings_week: number;
    bookings_month: number;
    utilization_today: number;
    most_popular_court: { name: string; count: number } | null;
    peak_time: string | null;
    // Revenue fields (owner only)
    revenue_today?: number; // cents
    revenue_month?: number; // cents
    revenue_change_percent?: number;
    currency?: string;
    online_bookings?: number;
    walkin_bookings?: number;
    upcoming_bookings?: UpcomingBooking[];
    daily_breakdown?: Array<{ date: string; revenue: number; bookings: number }>;
}

interface ApiOptions {
    signal?: AbortSignal;
}

// ---- API Service ----

export const clubOwnerApi = {
    // Club management
    async getMyClubs(options?: ApiOptions): Promise<ClubOwnerClub[]> {
        const response = await apiClient.get<ClubOwnerClub[]>('/club-owner/clubs', {
            signal: options?.signal,
        });
        return response.data;
    },

    async getClub(clubId: string, options?: ApiOptions): Promise<ClubOwnerClub> {
        const response = await apiClient.get<ClubOwnerClub>(`/club-owner/clubs/${clubId}`, {
            signal: options?.signal,
        });
        return response.data;
    },

    async updateClub(clubId: string, data: Partial<ClubOwnerClub>): Promise<ClubOwnerClub> {
        const response = await apiClient.patch<ClubOwnerClub>(`/club-owner/clubs/${clubId}`, data);
        return response.data;
    },

    // Dashboard
    async getDashboardStats(clubId: string, period: string = 'today', options?: ApiOptions): Promise<DashboardStats> {
        const response = await apiClient.get<{ stats: DashboardStats }>(`/club-owner/clubs/${clubId}/stats`, {
            params: { period },
            signal: options?.signal,
        });
        return response.data.stats;
    },

    // Courts
    async getCourts(clubId: string, options?: ApiOptions): Promise<ClubOwnerCourt[]> {
        const response = await apiClient.get<ClubOwnerCourt[]>(`/club-owner/clubs/${clubId}/courts`, {
            signal: options?.signal,
        });
        return response.data;
    },

    async createCourt(clubId: string, data: { name: string; type: 'INDOOR' | 'OUTDOOR'; sport?: 'PADEL' | 'TENNIS' }): Promise<ClubOwnerCourt> {
        const response = await apiClient.post<ClubOwnerCourt>(`/club-owner/clubs/${clubId}/courts`, data);
        return response.data;
    },

    async updateCourt(clubId: string, courtId: string, data: { name?: string; type?: 'INDOOR' | 'OUTDOOR'; is_active?: boolean }): Promise<ClubOwnerCourt> {
        const response = await apiClient.patch<ClubOwnerCourt>(`/club-owner/clubs/${clubId}/courts/${courtId}`, data);
        return response.data;
    },

    async deleteCourt(clubId: string, courtId: string): Promise<void> {
        await apiClient.delete(`/club-owner/clubs/${clubId}/courts/${courtId}`);
    },

    // Bookings
    async getBookings(clubId: string, params?: { from?: string; to?: string; status?: string }, options?: ApiOptions): Promise<ClubOwnerBooking[]> {
        const response = await apiClient.get<ClubOwnerBooking[]>(`/club-owner/clubs/${clubId}/bookings`, {
            params,
            signal: options?.signal,
        });
        return response.data;
    },

    async cancelBooking(bookingId: string): Promise<ClubOwnerBooking> {
        const response = await apiClient.patch<ClubOwnerBooking>(`/club-owner/bookings/${bookingId}`, {
            status: 'CANCELLED',
        });
        return response.data;
    },
};
