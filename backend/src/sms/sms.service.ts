import { Twilio } from 'twilio';
import { logger } from '../utils/logger';

const twilioClient = process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN
    ? new Twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
    : null;

const TWILIO_PHONE_NUMBER = process.env.TWILIO_PHONE_NUMBER;

interface SendSmsParams {
    to: string;
    body: string;
}

export async function sendSms(params: SendSmsParams): Promise<boolean> {
    const { to, body } = params;

    // Skip if Twilio not configured (dev mode)
    if (!twilioClient || !TWILIO_PHONE_NUMBER) {
        logger.warn('Twilio not configured, skipping SMS send', { to, body });
        return false;
    }

    try {
        const message = await twilioClient.messages.create({
            body,
            from: TWILIO_PHONE_NUMBER,
            to,
        });

        logger.info('SMS sent successfully', { to, messageSid: message.sid });
        return true;
    } catch (error) {
        logger.error('Failed to send SMS', { error, to });
        return false;
    }
}

// ============================================
// Booking Reminder SMS
// ============================================

interface BookingReminderParams {
    to: string;
    clubName: string;
    courtName: string;
    date: string;      // e.g., "Monday, Feb 13"
    time: string;      // e.g., "18:00"
    bookingId: string; // Short ID for confirmation
}

export async function sendBookingReminder(params: BookingReminderParams): Promise<boolean> {
    const { to, clubName, courtName, date, time, bookingId } = params;

    // Use last 6 chars of booking ID as confirmation code
    const confirmCode = bookingId.slice(-6).toUpperCase();

    const body = `PadelTime Reminder: Your booking at ${clubName} (${courtName}) is on ${date} at ${time}.

Reply YES to confirm you're coming.

Ref: ${confirmCode}`;

    return sendSms({ to, body });
}

// ============================================
// Parse Incoming SMS
// ============================================

export interface IncomingSms {
    from: string;
    body: string;
    messageSid: string;
}

export function isConfirmationReply(body: string): boolean {
    const normalized = body.trim().toUpperCase();
    return ['YES', 'Y', 'CONFIRM', 'OK', 'SI', 'OUI', 'JA'].includes(normalized);
}
