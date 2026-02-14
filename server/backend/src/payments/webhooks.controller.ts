import { Router, Request, Response } from 'express';
import Stripe from 'stripe';
import { constructWebhookEvent } from './stripe.service';
import supabase from '../db/client';
import { logger } from '../utils/logger';
import { createAuditLog } from '../utils/audit';

const router = Router();

/**
 * POST /webhooks/stripe
 * Handle Stripe webhook events (idempotent)
 */
router.post('/stripe', async (req: Request, res: Response) => {
    const signature = req.headers['stripe-signature'] as string;

    if (!signature) {
        return res.status(400).send('Missing signature');
    }

    let event: Stripe.Event;

    try {
        // Construct and verify webhook event
        event = constructWebhookEvent(req.body, signature);
    } catch (error) {
        logger.error('Webhook signature verification failed', error);
        return res.status(400).send('Webhook signature verification failed');
    }

    // Check for duplicate webhook (idempotency)
    const { data: existingEvent } = await supabase
        .from('stripe_webhook_events')
        .select('id')
        .eq('id', event.id)
        .single();

    if (existingEvent) {
        logger.info(`Duplicate webhook event: ${event.id}`);
        return res.json({ received: true, duplicate: true });
    }

    // Store webhook event
    await supabase
        .from('stripe_webhook_events')
        .insert({ id: event.id, type: event.type });

    // Handle event
    try {
        switch (event.type) {
            case 'payment_intent.succeeded':
                await handlePaymentSucceeded(event.data.object as Stripe.PaymentIntent);
                break;

            case 'payment_intent.payment_failed':
                await handlePaymentFailed(event.data.object as Stripe.PaymentIntent);
                break;

            case 'charge.refunded':
                await handleRefund(event.data.object as Stripe.Charge);
                break;

            default:
                logger.info(`Unhandled webhook event type: ${event.type}`);
        }
    } catch (error) {
        logger.error(`Error processing webhook ${event.type}`, error);
        return res.status(500).send('Webhook processing failed');
    }

    res.json({ received: true });
});

/**
 * Handle successful payment
 */
async function handlePaymentSucceeded(paymentIntent: Stripe.PaymentIntent) {
    logger.info(`Payment succeeded: ${paymentIntent.id}`);

    // Find payment record
    const { data: payment } = await supabase
        .from('payments')
        .select('*')
        .eq('stripe_payment_intent_id', paymentIntent.id)
        .single();

    if (!payment) {
        logger.error(`Payment not found for PI: ${paymentIntent.id}`);
        return;
    }

    // Update payment status
    await supabase
        .from('payments')
        .update({ status: 'SUCCEEDED' })
        .eq('id', payment.id);

    // Handle private booking
    if (payment.booking_id) {
        const { data: booking } = await supabase
            .from('bookings')
            .select('*')
            .eq('id', payment.booking_id)
            .single();

        if (booking && booking.type === 'PRIVATE') {
            // Confirm booking
            await supabase
                .from('bookings')
                .update({ status: 'CONFIRMED' })
                .eq('id', booking.id);

            // Update slot to BOOKED
            await supabase
                .from('court_slots')
                .update({
                    status: 'BOOKED',
                    hold_expires_at: null
                })
                .eq('id', booking.slot_id);

            await createAuditLog({
                actor_user_id: payment.user_id,
                action: 'PAYMENT_SUCCEEDED',
                entity_type: 'booking',
                entity_id: booking.id,
                metadata: { payment_intent_id: paymentIntent.id, amount: payment.amount }
            });
        }
    }

    // Handle public event
    if (payment.event_id) {
        // Lock event row
        const { data: event } = await supabase
            .from('events')
            .select('*')
            .eq('id', payment.event_id)
            .single();

        if (!event) return;

        // Update participant status and increment counters
        const { data: participant } = await supabase
            .from('event_participants')
            .select('*, users!inner(gender)')
            .eq('event_id', payment.event_id)
            .eq('payment_id', payment.id)
            .single();

        if (participant) {
            // Increment event counters
            const genderField = participant.users.gender === 'MALE' ? 'male_count' : 'female_count';

            await supabase
                .from('events')
                .update({
                    slots_filled: event.slots_filled + 1,
                    [genderField]: event[genderField] + 1
                })
                .eq('id', event.id);

            // Check if event is now full
            if (event.slots_filled + 1 === 4) {
                const now = new Date();
                const joinDeadline = new Date(event.join_deadline_at);

                if (now <= joinDeadline) {
                    // Confirm event
                    await supabase
                        .from('events')
                        .update({ status: 'CONFIRMED' })
                        .eq('id', event.id);

                    await supabase
                        .from('bookings')
                        .update({ status: 'CONFIRMED' })
                        .eq('id', event.booking_id);

                    await supabase
                        .from('court_slots')
                        .update({ status: 'BOOKED' })
                        .eq('id', event.slot_id);
                }
            }
        }
    }
}

/**
 * Handle failed payment
 */
async function handlePaymentFailed(paymentIntent: Stripe.PaymentIntent) {
    logger.info(`Payment failed: ${paymentIntent.id}`);

    const { data: payment } = await supabase
        .from('payments')
        .select('*')
        .eq('stripe_payment_intent_id', paymentIntent.id)
        .single();

    if (!payment) return;

    await supabase
        .from('payments')
        .update({ status: 'FAILED' })
        .eq('id', payment.id);

    // Release slot if it was held for private booking
    if (payment.booking_id) {
        const { data: booking } = await supabase
            .from('bookings')
            .select('*')
            .eq('id', payment.booking_id)
            .single();

        if (booking && booking.type === 'PRIVATE') {
            await supabase
                .from('court_slots')
                .update({
                    status: 'AVAILABLE',
                    hold_expires_at: null,
                    booking_id: null
                })
                .eq('id', booking.slot_id)
                .eq('status', 'HELD');

            await supabase
                .from('bookings')
                .update({ status: 'EXPIRED' })
                .eq('id', booking.id);
        }
    }
}

/**
 * Handle refund
 */
async function handleRefund(charge: Stripe.Charge) {
    logger.info(`Refund processed for charge: ${charge.id}`);

    if (!charge.payment_intent) return;

    const { data: payment } = await supabase
        .from('payments')
        .select('*')
        .eq('stripe_payment_intent_id', charge.payment_intent as string)
        .single();

    if (!payment) return;

    await supabase
        .from('payments')
        .update({ status: 'REFUNDED' })
        .eq('id', payment.id);

    await createAuditLog({
        actor_user_id: payment.user_id,
        action: 'PAYMENT_REFUNDED',
        entity_type: 'payment',
        entity_id: payment.id,
        metadata: { charge_id: charge.id, amount: charge.amount_refunded }
    });
}

export default router;
