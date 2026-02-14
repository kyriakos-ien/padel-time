import { Router, Request, Response } from 'express';
import { isConfirmationReply } from './sms.service';
import supabase from '../db/client';
import { logger } from '../utils/logger';

const router = Router();

/**
 * POST /sms/incoming
 * Twilio webhook for incoming SMS messages
 *
 * Twilio sends: From, Body, MessageSid, To, etc.
 * We respond with TwiML (can be empty for no reply)
 */
router.post('/incoming', async (req: Request, res: Response) => {
    try {
        const { From: from, Body: body, MessageSid: messageSid } = req.body;

        logger.info('Incoming SMS received', { from, body, messageSid });

        // Check if this is a confirmation reply
        if (isConfirmationReply(body)) {
            // Find the most recent booking for this phone number that:
            // 1. Has a reminder sent
            // 2. Is not yet checked in
            // 3. Is upcoming (start_at > now)
            // 4. Is CONFIRMED status
            const { data: booking, error } = await supabase
                .from('bookings')
                .select(`
                    id,
                    start_at,
                    checked_in_at,
                    guests!inner (phone)
                `)
                .eq('guests.phone', from)
                .eq('status', 'CONFIRMED')
                .not('reminder_sent_at', 'is', null)
                .is('checked_in_at', null)
                .gt('start_at', new Date().toISOString())
                .order('start_at', { ascending: true })
                .limit(1)
                .single();

            if (error || !booking) {
                // Try matching by user phone as fallback
                const { data: userBooking } = await supabase
                    .from('bookings')
                    .select(`
                        id,
                        start_at,
                        checked_in_at,
                        users!inner (phone)
                    `)
                    .eq('users.phone', from)
                    .eq('status', 'CONFIRMED')
                    .not('reminder_sent_at', 'is', null)
                    .is('checked_in_at', null)
                    .gt('start_at', new Date().toISOString())
                    .order('start_at', { ascending: true })
                    .limit(1)
                    .single();

                if (userBooking) {
                    // Mark as checked in
                    await supabase
                        .from('bookings')
                        .update({ checked_in_at: new Date().toISOString() })
                        .eq('id', userBooking.id);

                    logger.info('Booking confirmed via SMS (user)', {
                        bookingId: userBooking.id,
                        from
                    });
                } else {
                    logger.warn('No matching booking found for SMS confirmation', { from });
                }
            } else {
                // Mark as checked in
                await supabase
                    .from('bookings')
                    .update({ checked_in_at: new Date().toISOString() })
                    .eq('id', booking.id);

                logger.info('Booking confirmed via SMS (guest)', {
                    bookingId: booking.id,
                    from
                });
            }
        }

        // Respond with empty TwiML (no auto-reply SMS)
        // You could send a confirmation reply by returning TwiML:
        // res.type('text/xml').send('<Response><Message>Confirmed!</Message></Response>');
        res.type('text/xml').send('<Response></Response>');
    } catch (error) {
        logger.error('Error processing incoming SMS', { error });
        // Still return 200 to Twilio to prevent retries
        res.type('text/xml').send('<Response></Response>');
    }
});

export default router;
