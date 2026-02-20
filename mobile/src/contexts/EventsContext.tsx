import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { eventsApi } from '../services/api';
import { GameEvent, GenderRule, MatchType, ParticipantTeam } from '../services/api/types';

interface EventsState {
    events: GameEvent[];
    myEvents: GameEvent[];
    openEvents: GameEvent[];
    currentEvent: GameEvent | null;
    isLoading: boolean;
    error: string | null;
}

interface EventsActions {
    fetchEvents: (params?: {
        status?: string;
        gender_rule?: GenderRule;
        level?: number;
        from?: string;
        to?: string;
        club_id?: string;
        lat?: number;
        lng?: number;
        radius_km?: number;
    }) => Promise<void>;
    fetchOpenEvents: (params?: {
        lat?: number;
        lng?: number;
        radius_km?: number;
    }) => Promise<void>;
    fetchMyEvents: () => Promise<void>;
    fetchEvent: (eventId: string) => Promise<GameEvent | null>;
    createEvent: (data: {
        slot_id: string;
        gender_rule: GenderRule;
        match_type: MatchType;
        bring_partner: boolean;
    }) => Promise<{
        success: boolean;
        event?: GameEvent;
        clientSecret?: string;
        error?: string;
    }>;
    joinEvent: (eventId: string, team: ParticipantTeam) => Promise<{
        success: boolean;
        event?: GameEvent;
        clientSecret?: string;
        error?: string;
    }>;
    cancelParticipation: (eventId: string) => Promise<{
        success: boolean;
        refundAmount?: number;
        error?: string;
    }>;
    creatorCancel: (eventId: string) => Promise<{
        success: boolean;
        newCreatorId?: string;
        error?: string;
    }>;
    clearError: () => void;
    clearCurrentEvent: () => void;
}

interface EventsContextValue extends EventsState, EventsActions {}

const EventsContext = createContext<EventsContextValue | undefined>(undefined);

interface EventsProviderProps {
    children: ReactNode;
}

export function EventsProvider({ children }: EventsProviderProps) {
    const [state, setState] = useState<EventsState>({
        events: [],
        myEvents: [],
        openEvents: [],
        currentEvent: null,
        isLoading: false,
        error: null,
    });

    const setLoading = (isLoading: boolean) => {
        setState(prev => ({ ...prev, isLoading, error: null }));
    };

    const setError = (error: string) => {
        setState(prev => ({ ...prev, error, isLoading: false }));
    };

    const fetchEvents = useCallback(async (params?: {
        status?: string;
        gender_rule?: GenderRule;
        level?: number;
        from?: string;
        to?: string;
        club_id?: string;
        lat?: number;
        lng?: number;
        radius_km?: number;
    }) => {
        setLoading(true);
        try {
            const events = await eventsApi.getEvents(params as any);
            setState(prev => ({
                ...prev,
                events,
                isLoading: false,
            }));
        } catch (error: any) {
            setError(error.response?.data?.error?.message || 'Failed to fetch events');
        }
    }, []);

    const fetchOpenEvents = useCallback(async (params?: {
        lat?: number;
        lng?: number;
        radius_km?: number;
    }) => {
        setLoading(true);
        try {
            const openEvents = await eventsApi.getOpenEvents(params);
            setState(prev => ({
                ...prev,
                openEvents,
                isLoading: false,
            }));
        } catch (error: any) {
            setError(error.response?.data?.error?.message || 'Failed to fetch open events');
        }
    }, []);

    const fetchMyEvents = useCallback(async () => {
        setLoading(true);
        try {
            const myEvents = await eventsApi.getMyEvents();
            setState(prev => ({
                ...prev,
                myEvents,
                isLoading: false,
            }));
        } catch (error: any) {
            setError(error.response?.data?.error?.message || 'Failed to fetch your events');
        }
    }, []);

    const fetchEvent = useCallback(async (eventId: string): Promise<GameEvent | null> => {
        setLoading(true);
        try {
            const event = await eventsApi.getEvent(eventId);
            setState(prev => ({
                ...prev,
                currentEvent: event,
                isLoading: false,
            }));
            return event;
        } catch (error: any) {
            setError(error.response?.data?.error?.message || 'Failed to fetch event');
            return null;
        }
    }, []);

    const createEvent = useCallback(async (data: {
        slot_id: string;
        gender_rule: GenderRule;
        match_type: MatchType;
        bring_partner: boolean;
    }) => {
        setLoading(true);
        try {
            const response = await eventsApi.createEvent(data);
            setState(prev => ({
                ...prev,
                isLoading: false,
            }));
            return {
                success: true,
                event: response.event,
                clientSecret: response.payment.client_secret,
            };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Failed to create event',
            };
        }
    }, []);

    const joinEvent = useCallback(async (eventId: string, team: ParticipantTeam) => {
        setLoading(true);
        try {
            const response = await eventsApi.joinEvent(eventId, team);
            // Fetch the updated event since join endpoint doesn't return it
            const updatedEvent = await eventsApi.getEvent(eventId);
            setState(prev => ({
                ...prev,
                currentEvent: updatedEvent,
                openEvents: prev.openEvents.map(e =>
                    e.id === eventId ? updatedEvent : e
                ),
                isLoading: false,
            }));
            return {
                success: true,
                event: updatedEvent,
                clientSecret: response.payment.client_secret,
            };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Failed to join event',
            };
        }
    }, []);

    const cancelParticipation = useCallback(async (eventId: string) => {
        setLoading(true);
        try {
            const response = await eventsApi.cancelParticipation(eventId);
            // Remove from myEvents
            setState(prev => ({
                ...prev,
                myEvents: prev.myEvents.filter(e => e.id !== eventId),
                isLoading: false,
            }));
            return {
                success: true,
                refundAmount: response.refund_amount,
            };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Failed to cancel participation',
            };
        }
    }, []);

    const creatorCancel = useCallback(async (eventId: string) => {
        setLoading(true);
        try {
            const response = await eventsApi.creatorCancel(eventId);
            // Remove from myEvents if fully cancelled, or refresh
            setState(prev => ({
                ...prev,
                myEvents: prev.myEvents.filter(e => e.id !== eventId),
                isLoading: false,
            }));
            return {
                success: true,
                newCreatorId: response.new_creator_id,
            };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Failed to cancel event',
            };
        }
    }, []);

    const clearError = useCallback(() => {
        setState(prev => ({ ...prev, error: null }));
    }, []);

    const clearCurrentEvent = useCallback(() => {
        setState(prev => ({ ...prev, currentEvent: null }));
    }, []);

    const value: EventsContextValue = {
        ...state,
        fetchEvents,
        fetchOpenEvents,
        fetchMyEvents,
        fetchEvent,
        createEvent,
        joinEvent,
        cancelParticipation,
        creatorCancel,
        clearError,
        clearCurrentEvent,
    };

    return (
        <EventsContext.Provider value={value}>
            {children}
        </EventsContext.Provider>
    );
}

export function useEvents() {
    const context = useContext(EventsContext);
    if (context === undefined) {
        throw new Error('useEvents must be used within an EventsProvider');
    }
    return context;
}

export default EventsContext;
