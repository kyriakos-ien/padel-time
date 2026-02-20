import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { bookingsApi } from '../services/api';
import { Booking } from '../services/api/types';

interface BookingsState {
    bookings: Booking[];
    upcomingBookings: Booking[];
    pastBookings: Booking[];
    isLoading: boolean;
    error: string | null;
}

interface BookingsActions {
    fetchBookings: () => Promise<void>;
    fetchUpcomingBookings: () => Promise<void>;
    createBooking: (params: string | { court_id: string; start_at: string; end_at: string }) => Promise<{
        success: boolean;
        booking?: Booking;
        clientSecret?: string;
        error?: string;
    }>;
    cancelBooking: (bookingId: string) => Promise<{
        success: boolean;
        refundAmount?: number;
        error?: string;
    }>;
    clearError: () => void;
}

interface BookingsContextValue extends BookingsState, BookingsActions {}

const BookingsContext = createContext<BookingsContextValue | undefined>(undefined);

interface BookingsProviderProps {
    children: ReactNode;
}

export function BookingsProvider({ children }: BookingsProviderProps) {
    const [state, setState] = useState<BookingsState>({
        bookings: [],
        upcomingBookings: [],
        pastBookings: [],
        isLoading: false,
        error: null,
    });

    const setLoading = (isLoading: boolean) => {
        setState(prev => ({ ...prev, isLoading, error: null }));
    };

    const setError = (error: string) => {
        setState(prev => ({ ...prev, error, isLoading: false }));
    };

    const fetchBookings = useCallback(async () => {
        setLoading(true);
        try {
            const bookings = await bookingsApi.getMyBookings();
            const now = new Date();

            const upcoming = bookings.filter(b =>
                new Date(b.start_at) > now && b.status === 'CONFIRMED'
            );
            const past = bookings.filter(b =>
                new Date(b.start_at) <= now || b.status !== 'CONFIRMED'
            );

            setState(prev => ({
                ...prev,
                bookings,
                upcomingBookings: upcoming,
                pastBookings: past,
                isLoading: false,
            }));
        } catch (error: any) {
            setError(error.response?.data?.error?.message || 'Failed to fetch bookings');
        }
    }, []);

    const fetchUpcomingBookings = useCallback(async () => {
        setLoading(true);
        try {
            const upcomingBookings = await bookingsApi.getUpcomingBookings();
            setState(prev => ({
                ...prev,
                upcomingBookings,
                isLoading: false,
            }));
        } catch (error: any) {
            setError(error.response?.data?.error?.message || 'Failed to fetch upcoming bookings');
        }
    }, []);

    const createBooking = useCallback(async (params: string | { court_id: string; start_at: string; end_at: string }) => {
        setLoading(true);
        try {
            const response = await bookingsApi.createPrivateBooking(params);
            setState(prev => ({
                ...prev,
                isLoading: false,
            }));
            return {
                success: true,
                booking: response.booking,
                clientSecret: response.payment.client_secret,
            };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Failed to create booking',
            };
        }
    }, []);

    const cancelBooking = useCallback(async (bookingId: string) => {
        setLoading(true);
        try {
            const response = await bookingsApi.cancelBooking(bookingId);

            // Remove from local state
            setState(prev => ({
                ...prev,
                bookings: prev.bookings.filter(b => b.id !== bookingId),
                upcomingBookings: prev.upcomingBookings.filter(b => b.id !== bookingId),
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
                error: error.response?.data?.error?.message || 'Failed to cancel booking',
            };
        }
    }, []);

    const clearError = useCallback(() => {
        setState(prev => ({ ...prev, error: null }));
    }, []);

    const value: BookingsContextValue = {
        ...state,
        fetchBookings,
        fetchUpcomingBookings,
        createBooking,
        cancelBooking,
        clearError,
    };

    return (
        <BookingsContext.Provider value={value}>
            {children}
        </BookingsContext.Provider>
    );
}

export function useBookings() {
    const context = useContext(BookingsContext);
    if (context === undefined) {
        throw new Error('useBookings must be used within a BookingsProvider');
    }
    return context;
}

export default BookingsContext;
