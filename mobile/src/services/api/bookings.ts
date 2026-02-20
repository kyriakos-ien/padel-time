import apiClient from './client';
import { Booking, BookingStatus } from './types';

// Request types
type CreatePrivateBookingRequest =
    | { slot_id: string }
    | { court_id: string; start_at: string; end_at: string };

interface GetBookingsParams {
    status?: BookingStatus;
    from?: string;
    to?: string;
}

// Optional config for API calls (supports AbortController)
interface ApiOptions {
    signal?: AbortSignal;
}

// Response types
interface CreateBookingResponse {
    success: boolean;
    booking: Booking;
    payment_intent: {
        id: string;
        client_secret: string;
    };
}

interface CancelBookingResponse {
    success: boolean;
    message: string;
    refund_amount?: number;
}

// Bookings API Service
export const bookingsApi = {
    /**
     * Create a private booking (full court for 4 players)
     * Accepts either a slot_id string OR { court_id, start_at, end_at } for just-in-time slot creation.
     * Returns a Stripe PaymentIntent client_secret for payment.
     */
    async createPrivateBooking(
        params: string | { court_id: string; start_at: string; end_at: string }
    ): Promise<{ success: boolean; booking: Booking; payment: { client_secret: string; payment_intent_id: string } }> {
        const body: CreatePrivateBookingRequest = typeof params === 'string'
            ? { slot_id: params }
            : params;
        const response = await apiClient.post<CreateBookingResponse>('/bookings/private', body);
        return {
            success: response.data.success,
            booking: response.data.booking,
            payment: {
                client_secret: response.data.payment_intent.client_secret,
                payment_intent_id: response.data.payment_intent.id,
            },
        };
    },

    /**
     * Cancel a booking
     * Refund policy: Full refund if cancelled 24h+ before start
     */
    async cancelBooking(bookingId: string): Promise<CancelBookingResponse> {
        const response = await apiClient.post<CancelBookingResponse>(
            `/bookings/${bookingId}/cancel`
        );
        return response.data;
    },

    /**
     * Get user's bookings
     */
    async getMyBookings(params?: GetBookingsParams, options?: ApiOptions): Promise<Booking[]> {
        const response = await apiClient.get<{ success: boolean; bookings: Booking[] }>('/bookings', {
            params,
            signal: options?.signal,
        });
        return response.data.bookings || [];
    },

    /**
     * Get a specific booking
     */
    async getBooking(bookingId: string, options?: ApiOptions): Promise<Booking> {
        const response = await apiClient.get<{ success: boolean; booking: Booking }>(`/bookings/${bookingId}`, {
            signal: options?.signal,
        });
        return response.data.booking;
    },

    /**
     * Get upcoming bookings (both confirmed and pending payment)
     */
    async getUpcomingBookings(options?: ApiOptions): Promise<Booking[]> {
        const now = new Date().toISOString();
        // Fetch all future bookings, filter status on frontend
        // to include both CONFIRMED and PENDING_PAYMENT
        return this.getMyBookings({
            from: now,
        }, options);
    },

    /**
     * Get past bookings
     */
    async getPastBookings(): Promise<Booking[]> {
        const now = new Date().toISOString();
        return this.getMyBookings({
            to: now,
            status: 'CONFIRMED',
        });
    },
};

export default bookingsApi;
