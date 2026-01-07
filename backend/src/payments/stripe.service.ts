import Stripe from 'stripe';
import { logger } from '../utils/logger';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
    apiVersion: '2024-12-18.acacia'
});

interface CreatePaymentIntentParams {
    amount: number;
    currency: string;
    userId: string;
    bookingId?: string;
    eventId?: string;
    description: string;
}

/**
 * Create a Stripe PaymentIntent
 */
export async function createPaymentIntent(
    params: CreatePaymentIntentParams
): Promise<Stripe.PaymentIntent> {
    try {
        const paymentIntent = await stripe.paymentIntents.create({
            amount: params.amount,
            currency: params.currency,
            metadata: {
                user_id: params.userId,
                booking_id: params.bookingId || '',
                event_id: params.eventId || ''
            },
            description: params.description,
            automatic_payment_methods: {
                enabled: true
            }
        });

        logger.info(`PaymentIntent created: ${paymentIntent.id}`);
        return paymentIntent;
    } catch (error) {
        logger.error('Failed to create PaymentIntent', error);
        throw error;
    }
}

/**
 * Create a refund
 */
export async function createRefund(
    paymentIntentId: string,
    amount?: number
): Promise<Stripe.Refund> {
    try {
        const refund = await stripe.refunds.create({
            payment_intent: paymentIntentId,
            amount
        });

        logger.info(`Refund created: ${refund.id} for PI: ${paymentIntentId}`);
        return refund;
    } catch (error) {
        logger.error('Failed to create refund', error);
        throw error;
    }
}

/**
 * Create a Stripe Connect transfer (for club payouts)
 */
export async function createTransfer(
    amount: number,
    destination: string,
    metadata?: Record<string, string>
): Promise<Stripe.Transfer> {
    try {
        const transfer = await stripe.transfers.create({
            amount,
            currency: 'eur',
            destination,
            metadata
        });

        logger.info(`Transfer created: ${transfer.id} to ${destination}`);
        return transfer;
    } catch (error) {
        logger.error('Failed to create transfer', error);
        throw error;
    }
}

/**
 * Construct webhook event from request
 */
export function constructWebhookEvent(
    payload: string | Buffer,
    signature: string
): Stripe.Event {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!;

    try {
        return stripe.webhooks.constructEvent(payload, signature, webhookSecret);
    } catch (error) {
        logger.error('Webhook signature verification failed', error);
        throw error;
    }
}

export default stripe;
