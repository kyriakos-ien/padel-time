import apiClient from './client';

// Types
export type MatchResultStatus = 'DRAFT' | 'SUBMITTED' | 'CONFIRMED' | 'DISPUTED';

export interface SetScore {
    team1_score: number;
    team2_score: number;
}

export interface MatchResultScore {
    team1: string[]; // Array of 2 user IDs
    team2: string[]; // Array of 2 user IDs
    sets: SetScore[]; // 2-3 sets
}

export interface MatchResult {
    id: string;
    event_id: string | null;
    booking_id: string | null;
    score: MatchResultScore;
    status: MatchResultStatus;
    submitted_by_user_id: string;
    confirmed_by_user_ids: string[];
    created_at: string;
    updated_at: string;
}

export interface SubmitMatchResultRequest {
    team1: string[]; // Array of 2 user IDs
    team2: string[]; // Array of 2 user IDs
    sets: SetScore[]; // 2-3 sets (best of 3)
}

export interface SubmitMatchResultResponse {
    success: boolean;
    match_result: MatchResult;
}

export interface GetMatchResultResponse {
    success: boolean;
    match_result: MatchResult;
}

export interface ConfirmMatchResultResponse {
    success: boolean;
    match_result: MatchResult;
}

// Match Results API Service
export const matchResultsApi = {
    /**
     * Submit match result for an event (event creator only)
     * Must be within 24 hours after match ends
     */
    async submitMatchResult(
        eventId: string,
        data: SubmitMatchResultRequest
    ): Promise<MatchResult> {
        const response = await apiClient.post<SubmitMatchResultResponse>(
            `/events/${eventId}/match-results`,
            data
        );
        return response.data.match_result;
    },

    /**
     * Get match result for an event (if exists)
     */
    async getMatchResultForEvent(eventId: string): Promise<MatchResult | null> {
        try {
            const response = await apiClient.get<GetMatchResultResponse>(
                `/events/${eventId}/match-result`
            );
            return response.data.match_result;
        } catch (error: any) {
            if (error.response?.status === 404) {
                return null;
            }
            throw error;
        }
    },

    /**
     * Confirm a submitted match result (opponent only)
     * Must be a participant from the opposing team
     */
    async confirmMatchResult(matchResultId: string): Promise<MatchResult> {
        const response = await apiClient.post<ConfirmMatchResultResponse>(
            `/match-results/${matchResultId}/confirm`
        );
        return response.data.match_result;
    },

    /**
     * Get specific match result details (participants only)
     */
    async getMatchResult(matchResultId: string): Promise<MatchResult> {
        const response = await apiClient.get<GetMatchResultResponse>(
            `/match-results/${matchResultId}`
        );
        return response.data.match_result;
    },
};

export default matchResultsApi;
