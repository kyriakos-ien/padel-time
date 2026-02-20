import apiClient from './client';
import { Club, Court, CourtSlot, ClubAvailabilityResponse } from './types';

// Request types
interface NearbyClubsParams {
    lat: number;
    lng: number;
    radius_km?: number;
}

interface GetSlotsParams {
    from: string; // ISO date string
    to: string; // ISO date string
}

// Optional config for all API calls (supports AbortController)
interface ApiOptions {
    signal?: AbortSignal;
}

// Discovery API Service
export const discoveryApi = {
    /**
     * Get all active clubs
     */
    async getAllClubs(): Promise<Club[]> {
        const response = await apiClient.get<{ success: boolean; clubs: Club[] }>('/clubs');
        return response.data.clubs || [];
    },

    /**
     * Get nearby clubs using PostGIS geo search
     */
    async getNearbyClubs(params: NearbyClubsParams, options?: ApiOptions): Promise<Club[]> {
        const response = await apiClient.get<{ success: boolean; clubs: Club[] }>('/clubs/nearby', {
            params: {
                lat: params.lat,
                lng: params.lng,
                radius_km: params.radius_km || 20,
            },
            signal: options?.signal,
        });
        return response.data.clubs || [];
    },

    /**
     * Get club details by ID
     */
    async getClub(clubId: string): Promise<Club> {
        const response = await apiClient.get<{ success: boolean; club: Club }>(`/clubs/${clubId}`);
        return response.data.club;
    },

    /**
     * Get courts for a club
     */
    async getClubCourts(clubId: string): Promise<Court[]> {
        const response = await apiClient.get<{ success: boolean; courts: Court[] }>(`/clubs/${clubId}/courts`);
        return response.data.courts || [];
    },

    /**
     * Get available slots for a court
     */
    async getCourtSlots(courtId: string, params: GetSlotsParams): Promise<CourtSlot[]> {
        const response = await apiClient.get<{ success: boolean; slots: CourtSlot[] }>(`/courts/${courtId}/slots`, {
            params: {
                from: params.from,
                to: params.to,
            },
        });
        return response.data.slots || [];
    },

    /**
     * Get dynamic slot availability for a club
     */
    async getClubAvailability(
        clubId: string,
        date: string,      // YYYY-MM-DD
        duration: number    // minutes
    ): Promise<ClubAvailabilityResponse> {
        const response = await apiClient.get<{ success: boolean } & ClubAvailabilityResponse>(
            `/clubs/${clubId}/availability`,
            { params: { date, duration } }
        );
        return response.data;
    },

    /**
     * Search clubs by name or city
     */
    async searchClubs(query: string): Promise<Club[]> {
        const response = await apiClient.get<{ success: boolean; clubs: Club[] }>('/clubs/search', {
            params: { q: query },
        });
        return response.data.clubs || [];
    },
};

export default discoveryApi;
