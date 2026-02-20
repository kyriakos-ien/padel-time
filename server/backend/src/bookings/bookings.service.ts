import Stripe from 'stripe';
import supabase from '../db/client';
import { Booking, LockedSlot, SlotDuration } from '../types/database';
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
 * Ensure a court_slots row exists for the given court + time window.
 * If one already exists, return its ID. Otherwise validate the slot
 * against club config and insert a new AVAILABLE row.
 */
export async function ensureSlotExists(
    courtId: string,
    startAt: string,
    endAt: string
): Promise<string> {
    // Check if a slot already exists for this court + time
    const { data: existing } = await supabase
        .from('court_slots')
        .select('id, status')
        .eq('court_id', courtId)
        .eq('start_at', startAt)
        .eq('end_at', endAt)
        .maybeSingle();

    if (existing) {
        return existing.id;
    }

    // Validate: court exists, is active PADEL, get club
    const { data: court } = await supabase
        .from('courts')
        .select('*, clubs(*)')
        .eq('id', courtId)
        .eq('is_active', true)
        .eq('sport', 'PADEL')
        .single();

    if (!court) {
        throw new NotFoundError('Court not found or not active');
    }

    const club = court.clubs as any;

    // Validate duration is in club.slot_durations
    const startMs = new Date(startAt).getTime();
    const endMs = new Date(endAt).getTime();
    const durationMinutes = Math.round((endMs - startMs) / (1000 * 60));

    if (!club.slot_durations?.includes(durationMinutes as SlotDuration)) {
        throw new BadRequestError(
            `Invalid slot duration ${durationMinutes}min. Club supports: ${club.slot_durations?.join(', ')} minutes`
        );
    }

    // Validate: time falls within operating hours
    const slotDate = new Date(startAt);
    const weekday = slotDate.getUTCDay();

    const { data: hours } = await supabase
        .from('club_open_hours')
        .select('*')
        .eq('club_id', club.id)
        .eq('weekday', weekday);

    if (!hours || hours.length === 0) {
        throw new BadRequestError('Club is closed on this day');
    }

    // Validate: no overlapping confirmed booking or active hold
    const { data: conflicting } = await supabase
        .from('bookings')
        .select('id')
        .eq('court_id', courtId)
        .in('status', ['CONFIRMED', 'PENDING_PAYMENT'])
        .lt('start_at', endAt)
        .gt('end_at', startAt)
        .limit(1);

    if (conflicting && conflicting.length > 0) {
        throw new ConflictError('This time slot is already booked');
    }

    const now = new Date().toISOString();
    const { data: heldConflict } = await supabase
        .from('court_slots')
        .select('id')
        .eq('court_id', courtId)
        .eq('status', 'HELD')
        .gte('hold_expires_at', now)
        .lt('start_at', endAt)
        .gt('end_at', startAt)
        .limit(1);

    if (heldConflict && heldConflict.length > 0) {
        throw new ConflictError('This time slot is currently held by another user');
    }

    // Insert new AVAILABLE slot
    const { data: newSlot, error: insertError } = await supabase
        .from('court_slots')
        .insert({
            court_id: courtId,
            start_at: startAt,
            end_at: endAt,
            status: 'AVAILABLE',
        })
        .select('id')
        .single();

    if (insertError || !newSlot) {
        logger.error('Failed to create court slot', insertError);
        throw new BadRequestError('Failed to reserve time slot');
    }

    return newSlot.id;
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
    // Get booking (without user_id filter — we check ownership below)
    const { data: booking, error } = await supabase
        .from('bookings')
        .select('*')
        .eq('id', bookingId)
        .single();

    if (error || !booking) {
        throw new NotFoundError('Booking not found');
    }

    // Ownership check: direct user_id match or guest phone match
    let isOwner = booking.user_id === userId;
    if (!isOwner && booking.guest_id) {
        isOwner = await isGuestOwnedByUser(userId, booking.guest_id);
    }
    if (!isOwner) {
        throw new NotFoundError('Booking not found');
    }

    if (booking.status === 'CANCELLED' || booking.status === 'REFUNDED') {
        throw new BadRequestError('Booking already cancelled');
    }

    // Calculate if refund eligible (>= 24h before start, only for online-paid bookings)
    const startTime = new Date(booking.start_at);
    const now = new Date();
    const hoursUntilStart = (startTime.getTime() - now.getTime()) / (1000 * 60 * 60);
    const hasOnlinePayment = booking.type !== 'MANUAL';
    const refundEligible = hasOnlinePayment && hoursUntilStart >= 24;

    // Update booking status — manual bookings are always CANCELLED (no online payment to refund)
    const newStatus = refundEligible ? 'REFUNDED' : 'CANCELLED';

    await supabase
        .from('bookings')
        .update({ status: newStatus, cancelled_by: 'USER' })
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
 * Get a single booking by ID
 * Ownership: user_id matches OR guest phone matches
 */
export async function getBookingById(userId: string, bookingId: string): Promise<Booking> {
    const { data: booking, error } = await supabase
        .from('bookings')
        .select(`
      *,
      clubs:club_id(*),
      courts:court_id(*)
    `)
        .eq('id', bookingId)
        .single();

    if (error || !booking) {
        throw new NotFoundError('Booking not found');
    }

    // Check ownership: direct user_id match
    if (booking.user_id === userId) {
        return booking;
    }

    // Check ownership: guest phone match
    if (booking.guest_id) {
        const owns = await isGuestOwnedByUser(userId, booking.guest_id);
        if (owns) return booking;
    }

    throw new NotFoundError('Booking not found');
}

/**
 * Check if a club_guest record belongs to a user by phone match
 */
async function isGuestOwnedByUser(userId: string, guestId: string): Promise<boolean> {
    const { data: userData } = await supabase
        .from('users')
        .select('phone_number')
        .eq('id', userId)
        .single();

    if (!userData?.phone_number) return false;

    const { data: guest } = await supabase
        .from('club_guests')
        .select('phone')
        .eq('id', guestId)
        .single();

    if (!guest?.phone) return false;

    return normalizePhone(userData.phone_number) === normalizePhone(guest.phone);
}

/**
 * Normalize phone to digits-only (with leading +)
 * e.g. "+30 694 123 4567" → "+306941234567"
 */
function normalizePhone(phone: string): string {
    return phone.replace(/[\s\-()]/g, '');
}

/**
 * Get IDs of club_guests whose phone matches the user's phone
 * Admin strips spaces when storing guest phones, so we normalize before comparing
 */
async function getMatchingGuestIds(userId: string): Promise<string[]> {
    const { data: userData } = await supabase
        .from('users')
        .select('phone_number')
        .eq('id', userId)
        .single();

    if (!userData?.phone_number) return [];

    const normalized = normalizePhone(userData.phone_number);

    // Query with normalized phone (admin stores phones space-stripped)
    const { data: guests } = await supabase
        .from('club_guests')
        .select('id, phone')
        .eq('phone', normalized);

    // Also check with original format in case it was stored differently
    if (!guests || guests.length === 0) {
        const { data: guestsOriginal } = await supabase
            .from('club_guests')
            .select('id, phone')
            .eq('phone', userData.phone_number);

        return (guestsOriginal || []).map(g => g.id);
    }

    return guests.map(g => g.id);
}

/**
 * Get user's bookings
 * Includes direct bookings (user_id) and admin-created manual bookings (guest phone match)
 */
export async function getUserBookings(userId: string): Promise<Booking[]> {
    // Get direct bookings
    const { data: directBookings, error } = await supabase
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

    // Get guest bookings (admin-created manual bookings for this phone)
    const guestIds = await getMatchingGuestIds(userId);
    let guestBookings: Booking[] = [];

    if (guestIds.length > 0) {
        const { data: gBookings } = await supabase
            .from('bookings')
            .select(`
        *,
        clubs:club_id(*),
        courts:court_id(*)
      `)
            .is('user_id', null)
            .in('guest_id', guestIds)
            .order('start_at', { ascending: false });

        guestBookings = gBookings || [];
    }

    // Merge, deduplicate by id, sort by start_at desc
    const allBookings = [...(directBookings || []), ...guestBookings];
    const seen = new Set<string>();
    const unique = allBookings.filter(b => {
        if (seen.has(b.id)) return false;
        seen.add(b.id);
        return true;
    });

    unique.sort((a, b) => new Date(b.start_at).getTime() - new Date(a.start_at).getTime());

    return unique;
}
