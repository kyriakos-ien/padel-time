import apiClient from './client';
import { GameEvent, GenderRule, MatchType, ParticipantTeam, EventStatus } from './types';

// Request types
interface CreateEventRequest {
    slot_id: string;
    gender_rule: GenderRule;
    match_type: MatchType;
    bring_partner: boolean;
}

interface JoinEventRequest {
    team: ParticipantTeam;
}

interface GetEventsParams {
    status?: EventStatus;
    gender_rule?: GenderRule;
    level?: number;
    from?: string;
    to?: string;
    club_id?: string;
    lat?: number;
    lng?: number;
    radius_km?: number;
}

// Optional config for API calls (supports AbortController)
interface ApiOptions {
    signal?: AbortSignal;
}

// Response types (matching backend response format)
interface CreateEventResponse {
    success: boolean;
    event: GameEvent;
    booking: any;
    payment_intent: {
        id: string;
        client_secret: string;
    };
}

interface JoinEventResponse {
    success: boolean;
    participant: any;
    payment_intent: {
        id: string;
        client_secret: string;
    };
}

interface CancelParticipationResponse {
    success: boolean;
    message: string;
    refund_amount?: number;
}

interface CreatorCancelResponse {
    success: boolean;
    message: string;
    new_creator_id?: string;
}

// Events API Service (Public Games)
export const eventsApi = {
    /**
     * Create a public game
     * Gender rules: MIXED (2 men + 2 women) or SAME_GENDER (all same)
     */
    async createEvent(data: CreateEventRequest): Promise<{ success: boolean; event: GameEvent; payment: { client_secret: string; payment_intent_id: string } }> {
        const response = await apiClient.post<CreateEventResponse>('/events', data);
        // Transform backend response to frontend expected format
        return {
            success: response.data.success,
            event: response.data.event,
            payment: {
                client_secret: response.data.payment_intent.client_secret,
                payment_intent_id: response.data.payment_intent.id,
            },
        };
    },

    /**
     * Join a public game
     * Validates: skill level match, gender rules, available slots
     */
    async joinEvent(eventId: string, team: ParticipantTeam): Promise<{ success: boolean; event: GameEvent; payment: { client_secret: string; payment_intent_id: string } }> {
        const response = await apiClient.post<JoinEventResponse>(`/events/${eventId}/join`, {
            team,
        } as JoinEventRequest);
        // Transform backend response to frontend expected format
        // Note: joinEvent returns participant, not event - we'll need to fetch the event separately if needed
        return {
            success: response.data.success,
            event: {} as GameEvent, // Event not returned by join endpoint
            payment: {
                client_secret: response.data.payment_intent.client_secret,
                payment_intent_id: response.data.payment_intent.id,
            },
        };
    },

    /**
     * Confirm payment after Stripe payment succeeds
     * Updates event counters and adds user to the match
     */
    async confirmPayment(eventId: string, paymentIntentId: string): Promise<{ success: boolean; event: GameEvent }> {
        const response = await apiClient.post<{ success: boolean; event: GameEvent }>(
            `/events/${eventId}/confirm-payment`,
            { payment_intent_id: paymentIntentId }
        );
        return response.data;
    },

    /**
     * Switch team in a public game
     * Only allowed before game is full
     */
    async switchTeam(eventId: string): Promise<{ success: boolean; new_team: ParticipantTeam }> {
        const response = await apiClient.patch<{ success: boolean; new_team: ParticipantTeam }>(
            `/events/${eventId}/switch-team`
        );
        return response.data;
    },

    /**
     * Cancel participation in a game
     * Refund policy: Full refund if > 24h before start
     */
    async cancelParticipation(eventId: string): Promise<CancelParticipationResponse> {
        const response = await apiClient.post<CancelParticipationResponse>(
            `/events/${eventId}/cancel-participation`
        );
        return response.data;
    },

    /**
     * Creator cancels the game
     * Ownership transfers to earliest joiner if any
     */
    async creatorCancel(eventId: string): Promise<CreatorCancelResponse> {
        const response = await apiClient.post<CreatorCancelResponse>(
            `/events/${eventId}/creator-cancel`
        );
        return response.data;
    },

    /**
     * Get available public games
     */
    async getEvents(params?: GetEventsParams, options?: ApiOptions): Promise<GameEvent[]> {
        const response = await apiClient.get<{ success: boolean; events: GameEvent[] }>('/events', {
            params,
            signal: options?.signal,
        });
        return response.data.events || [];
    },

    /**
     * Get a specific event by ID (user must be creator or participant)
     */
    async getEvent(eventId: string, options?: ApiOptions): Promise<GameEvent> {
        const response = await apiClient.get<{ success: boolean; event: GameEvent }>(`/events/${eventId}`, {
            signal: options?.signal,
        });
        return response.data.event;
    },

    /**
     * Get events user is participating in (as creator or participant)
     */
    async getMyEvents(options?: ApiOptions): Promise<GameEvent[]> {
        const response = await apiClient.get<{ success: boolean; events: GameEvent[] }>('/events/my', {
            signal: options?.signal,
        });
        return response.data.events || [];
    },

    /**
     * Get event requiring score submission (most recent ended event where user is creator)
     */
    async getEventRequiringScore(): Promise<GameEvent | null> {
        try {
            const response = await apiClient.get<{ success: boolean; event: GameEvent }>('/events/requiring-score');
            return response.data.event;
        } catch (error: any) {
            if (error.response?.status === 404) {
                return null;
            }
            throw error;
        }
    },

    /**
     * Get open events matching user's criteria
     */
    async getOpenEvents(params?: {
        lat?: number;
        lng?: number;
        radius_km?: number;
    }, options?: ApiOptions): Promise<GameEvent[]> {
        return this.getEvents({
            status: 'OPEN',
            ...params,
        }, options);
    },

    /**
     * Get events by skill level
     */
    async getEventsByLevel(level: number): Promise<GameEvent[]> {
        return this.getEvents({
            status: 'OPEN',
            level,
        });
    },
};

export default eventsApi;
