import supabase from '../db/client';
import { logger } from '../utils/logger';
import { createRefund } from '../payments/stripe.service';

/**
 * Expire unfilled events past join deadline
 * Refund all participants
 */
export async function expireUnfilledEvents(): Promise<void> {
    const now = new Date().toISOString();

    // Find events past deadline that are not full
    const { data: expiredEvents } = await supabase
        .from('events')
        .select('*')
        .eq('status', 'OPEN')
        .lt('join_deadline_at', now)
        .lt('slots_filled', 4);

    if (!expiredEvents || expiredEvents.length === 0) {
        return;
    }

    logger.info(`Expiring ${expiredEvents.length} unfilled events`);

    for (const event of expiredEvents) {
        try {
            await expireEvent(event.id);
        } catch (error) {
            logger.error(`Failed to expire event ${event.id}`, error);
        }
    }
}

/**
 * Expire a single event and refund all participants
 */
async function expireEvent(eventId: string): Promise<void> {
    // Update event status
    await supabase
        .from('events')
        .update({ status: 'EXPIRED' })
        .eq('id', eventId);

    // Get associated booking
    const { data: event } = await supabase
        .from('events')
        .select('booking_id, slot_id')
        .eq('id', eventId)
        .single();

    if (!event) return;

    // Update booking
    await supabase
        .from('bookings')
        .update({ status: 'EXPIRED' })
        .eq('id', event.booking_id);

    // Release slot
    await supabase
        .from('court_slots')
        .update({
            status: 'AVAILABLE',
            event_id: null,
            booking_id: null
        })
        .eq('id', event.slot_id);

    // Refund all participants
    const { data: payments } = await supabase
        .from('payments')
        .select('*')
        .eq('event_id', eventId)
        .eq('status', 'SUCCEEDED');

    if (payments && payments.length > 0) {
        for (const payment of payments) {
            try {
                await createRefund(payment.stripe_payment_intent_id);

                await supabase
                    .from('payments')
                    .update({ status: 'REFUNDED' })
                    .eq('id', payment.id);
            } catch (error) {
                logger.error(`Failed to refund payment ${payment.id}`, error);
            }
        }
    }

    logger.info(`Expired event ${eventId} and refunded ${payments?.length || 0} participants`);
}
