import apiClient from './client';
import { User, Gender } from './types';

// Request types
interface UpdateProfileRequest {
    first_name?: string;
    last_name?: string;
    email?: string | null;
    level?: number;
    date_of_birth?: string | null;
    avatar_url?: string | null;
    strong_hand?: 'LEFT' | 'RIGHT' | null;
    preferred_court_side?: 'LEFT' | 'RIGHT' | null;
    preferred_time_of_day?: 'MORNING' | 'AFTERNOON' | 'EVENING' | null;
}

// Response types
interface UserStatsResponse {
    matches_played: number;
    matches_won: number;
    win_rate: number;
    current_streak: number;
    level: number;
    points: number;
    rank: number;
}

interface LeaderboardEntry {
    rank: number;
    user: User;
    points: number;
    matches_played: number;
    win_rate: number;
}

// User API Service
export const userApi = {
    /**
     * Get current user's profile
     */
    async getProfile(): Promise<User> {
        const response = await apiClient.get<User>('/users/me');
        return response.data;
    },

    /**
     * Update user profile
     */
    async updateProfile(data: UpdateProfileRequest): Promise<User> {
        const response = await apiClient.patch<User>('/users/me', data);
        return response.data;
    },

    /**
     * Get user's stats
     */
    async getMyStats(): Promise<UserStatsResponse> {
        const response = await apiClient.get<UserStatsResponse>('/users/me/stats');
        return response.data;
    },

    /**
     * Get another user's public profile
     */
    async getUserProfile(userId: string): Promise<User> {
        const response = await apiClient.get<User>(`/users/${userId}`);
        return response.data;
    },

    /**
     * Get leaderboard
     */
    async getLeaderboard(params?: {
        limit?: number;
        offset?: number;
        city?: string;
    }): Promise<LeaderboardEntry[]> {
        const response = await apiClient.get<LeaderboardEntry[]>('/users/leaderboard', {
            params,
        });
        return response.data;
    },

    /**
     * Get user's friends/connections
     */
    async getFriends(): Promise<User[]> {
        const response = await apiClient.get<User[]>('/users/me/friends');
        return response.data;
    },

    /**
     * Add friend
     */
    async addFriend(userId: string): Promise<{ success: boolean; message: string }> {
        const response = await apiClient.post<{ success: boolean; message: string }>(
            `/users/me/friends/${userId}`
        );
        return response.data;
    },

    /**
     * Remove friend
     */
    async removeFriend(userId: string): Promise<{ success: boolean; message: string }> {
        const response = await apiClient.delete<{ success: boolean; message: string }>(
            `/users/me/friends/${userId}`
        );
        return response.data;
    },

    /**
     * Delete account (soft delete)
     */
    async deleteAccount(): Promise<{ success: boolean; message: string }> {
        const response = await apiClient.delete<{ success: boolean; message: string }>(
            '/users/me'
        );
        return response.data;
    },
};

export default userApi;
