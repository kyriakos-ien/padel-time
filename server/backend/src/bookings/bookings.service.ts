import Stripe from 'stripe';
import supabase from '../db/client';
import { Booking, CourtSlot, LockedSlot } from '../types/database';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors';
import { logger } from '../utils/logger';
import { calculateSlotPrice } from '../payments/pricing.service';
import { createPaymentIntent } from '../payments/stripe.service';
import { createAuditLog } from '../utils/audit';

const HOLD_DURATION_MINUTES = parseInt(process.env.SLOT_HOLD_DURATION_MINUTES || '10');

interface CreateBookingResult {
    booking: Booking;
    paymentIntent: Stripe.PaymentIntent;
}

interface CancelBookingResult {
    refundIssued: boolean;
    refundAmount?: number;
}

/**
 * Create a private booking
 * Implements row-level locking to prevent double booking
 */
export async function createPrivateBooking(
    userId: string,
    slotId: string
): Promise<CreateBookingResult> {
    // Start transaction - RPC returns an array since it uses RETURNS TABLE
    const { data: slotRows, error: slotError } = await supabase
        .rpc('lock_slot_for_booking', { slot_id: slotId }) as { data: LockedSlot[] | null; error: any };

    if (slotError || !slotRows || slotRows.length === 0) {
        throw new NotFoundError('Slot not found');
    }

    // Get the first (and only) row from the result
    const slot = slotRows[0];

    // Verify slot is available
    if (slot.status !== 'AVAILABLE') {
        throw new ConflictError('Slot is not available');
    }

    // Get court and club details
    const { data: court } = await supabase
        .from('courts')
        .select('*, clubs(*)')
        .eq('id', slot.court_id)
        .single();

    if (!court) {
        throw new NotFoundError('Court not found');
    }

    // Calculate price (based on slot duration)
    const slotStartMs = new Date(slot.start_at).getTime();
    const slotEndMs = new Date(slot.end_at).getTime();
    const durationMinutes = Math.round((slotEndMs - slotStartMs) / (1000 * 60));

    const price = await calculateSlotPrice(
        court.club_id,
        slot.court_id,
        new Date(slot.start_at),
        durationMinutes
    );

    // Set slot to HELD
    const holdExpiresAt = new Date(Date.now() + HOLD_DURATION_MINUTES * 60 * 1000);

    const { error: updateSlotError } = await supabase
        .from('court_slots')
        .update({
            status: 'HELD',
            hold_expires_at: holdExpiresAt.toISOString()
        })
        .eq('id', slotId)
        .eq('status', 'AVAILABLE'); // Optimistic locking

    if (updateSlotError) {
        throw new ConflictError('Failed to reserve slot');
    }

    // Create booking
    const { data: booking, error: bookingError } = await supabase
        .from('bookings')
        .insert({
            type: 'PRIVATE',
            user_id: userId,
            club_id: court.club_id,
            court_id: court.id,
            slot_id: slotId,
            start_at: slot.start_at,
            end_at: slot.end_at,
            status: 'PENDING_PAYMENT',
            price_total: price.amount,
            currency: price.currency
        })
        .select()
        .single();

    if (bookingError || !booking) {
        logger.error('Failed to create booking', bookingError);
        throw new BadRequestError('Failed to create booking');
    }

    // Update slot with booking reference
    await supabase
        .from('court_slots')
        .update({ booking_id: booking.id })
        .eq('id', slotId);

    // Create Stripe PaymentIntent
    const paymentIntent = await createPaymentIntent({
        amount: price.amount,
        currency: price.currency,
        userId,
        bookingId: booking.id,
        description: `Private booking at ${court.clubs.name} - ${court.name}`
    });

    // Create audit log
    await createAuditLog({
        actor_user_id: userId,
        action: 'BOOKING_CREATED',
        entity_type: 'booking',
        entity_id: booking.id,
        metadata: { type: 'PRIVATE', slot_id: slotId, price: price.amount }
    });

    logger.info(`Private booking created: ${booking.id} for user ${userId}`);

    return { booking, paymentIntent };
}

/**
 * Cancel a booking
 * Refund if >= 24h before start time
 */
export async function cancelBooking(
    userId: string,
    bookingId: string
): Promise<CancelBookingResult> {
    // Get booking
    const { data: booking, error } = await supabase
        .from('bookings')
        .select('*')
        .eq('id', bookingId)
        .eq('user_id', userId)
        .single();

    if (error || !booking) {
        throw new NotFoundError('Booking not found');
    }

    if (booking.status === 'CANCELLED' || booking.status === 'REFUNDED') {
        throw new BadRequestError('Booking already cancelled');
    }

    // Calculate if refund eligible (>= 24h before start)
    const startTime = new Date(booking.start_at);
    const now = new Date();
    const hoursUntilStart = (startTime.getTime() - now.getTime()) / (1000 * 60 * 60);
    const refundEligible = hoursUntilStart >= 24;

    // Update booking status
    const newStatus = refundEligible ? 'REFUNDED' : 'CANCELLED';

    await supabase
        .from('bookings')
        .update({ status: newStatus })
        .eq('id', bookingId);

    // Release slot (always, regardless of refund)
    await supabase
        .from('court_slots')
        .update({
            status: 'AVAILABLE',
            booking_id: null,
            event_id: null,
            hold_expires_at: null
        })
        .eq('id', booking.slot_id);

    let refundAmount: number | undefined;

    // Process refund if eligible
    if (refundEligible && booking.status === 'CONFIRMED') {
        // Get payment
        const { data: payment } = await supabase
            .from('payments')
            .select('*')
            .eq('booking_id', bookingId)
            .eq('status', 'SUCCEEDED')
            .single();

        if (payment) {
            // Issue refund via Stripe
            const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
                apiVersion: '2024-12-18.acacia'
            });

            const refund = await stripe.refunds.create({
                payment_intent: payment.stripe_payment_intent_id
            });

            // Update payment record
            await supabase
                .from('payments')
                .update({
                    status: 'REFUNDED',
                    stripe_refund_id: refund.id
                })
                .eq('id', payment.id);

            refundAmount = payment.amount;
        }
    }

    // Create audit log
    await createAuditLog({
        actor_user_id: userId,
        action: 'BOOKING_CANCELLED',
        entity_type: 'booking',
        entity_id: bookingId,
        metadata: { refund_eligible: refundEligible, refund_amount: refundAmount }
    });

    logger.info(`Booking cancelled: ${bookingId}, refund: ${refundEligible}`);

    return {
        refundIssued: refundEligible,
        refundAmount
    };
}

/**
 * Get user's bookings
 */
export async function getUserBookings(userId: string): Promise<Booking[]> {
    const { data: bookings, error } = await supabase
        .from('bookings')
        .select(`
      *,
      clubs:club_id(*),
      courts:court_id(*)
    `)
        .eq('user_id', userId)
        .order('start_at', { ascending: false });

    if (error) {
        logger.error('Failed to fetch bookings', error);
        throw new BadRequestError('Failed to fetch bookings');
    }

    return bookings || [];
}
