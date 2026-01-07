import Stripe from 'stripe';
import supabase from '../db/client';
import { Event, EventParticipant, Booking, GenderRule } from '../types/database';
import { BadRequestError, ConflictError, NotFoundError, ForbiddenError } from '../utils/errors';
import { logger } from '../utils/logger';
import { calculateSlotPrice, validatePublicGamePrice, calculateJoinPrice } from '../payments/pricing.service';
import { createPaymentIntent, createRefund } from '../payments/stripe.service';
import { createAuditLog } from '../utils/audit';

interface CreateEventResult {
    event: Event;
    booking: Booking;
    paymentIntent: Stripe.PaymentIntent;
}

interface JoinEventResult {
    participant: EventParticipant;
    paymentIntent: Stripe.PaymentIntent;
}

interface CancelParticipationResult {
    refundIssued: boolean;
    refundAmount?: number;
}

interface CreatorCancelResult {
    newCreatorId: string;
    refundIssued: boolean;
}

/**
 * Create a public game event
 */
export async function createEvent(
    userId: string,
    slotId: string,
    genderRule: GenderRule,
    partnerUserId?: string
): Promise<CreateEventResult> {
    // Get user details
    const { data: creator } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

    if (!creator) {
        throw new NotFoundError('User not found');
    }

    // Get slot details
    const { data: slot } = await supabase
        .from('court_slots')
        .select('*, courts!inner(*, clubs!inner(*))')
        .eq('id', slotId)
        .single();

    if (!slot) {
        throw new NotFoundError('Slot not found');
    }

    if (slot.status !== 'AVAILABLE') {
        throw new ConflictError('Slot is not available');
    }

    // Verify can create event (must be >= 24h before start)
    const startTime = new Date(slot.start_at);
    const now = new Date();
    const joinDeadline = new Date(startTime.getTime() - 24 * 60 * 60 * 1000);

    if (now >= joinDeadline) {
        throw new BadRequestError('Cannot create event within 24 hours of start time');
    }

    // Calculate price
    const price = await calculateSlotPrice(
        slot.courts.club_id,
        slot.court_id,
        startTime
    );

    // Validate price divisible by 4
    if (!validatePublicGamePrice(price.amount)) {
        throw new BadRequestError('Slot price must be divisible by 4 for public games');
    }

    const joinPrice = calculateJoinPrice(price.amount);

    // Validate partner if provided
    let partner = null;
    if (partnerUserId) {
        const { data: partnerData } = await supabase
            .from('users')
            .select('*')
            .eq('id', partnerUserId)
            .single();

        if (!partnerData) {
            throw new NotFoundError('Partner user not found');
        }

        if (partnerData.level !== creator.level) {
            throw new BadRequestError('Partner must have same skill level');
        }

        partner = partnerData;
    }

    // Start transaction: reserve slot
    const { error: slotUpdateError } = await supabase
        .from('court_slots')
        .update({ status: 'RESERVED_PUBLIC' })
        .eq('id', slotId)
        .eq('status', 'AVAILABLE');

    if (slotUpdateError) {
        throw new ConflictError('Failed to reserve slot');
    }

    // Create booking
    const { data: booking, error: bookingError } = await supabase
        .from('bookings')
        .insert({
            type: 'PUBLIC_EVENT',
            user_id: userId,
            club_id: slot.courts.club_id,
            court_id: slot.court_id,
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
        throw new BadRequestError('Failed to create booking');
    }

    // Create event
    const initialMaleCount = creator.gender === 'MALE' ? (partner ? 2 : 1) : 0;
    const initialFemaleCount = creator.gender === 'FEMALE' ? (partner ? 2 : 1) : 0;
    const initialSlotsFilled = partner ? 2 : 1;

    const { data: event, error: eventError } = await supabase
        .from('events')
        .insert({
            booking_id: booking.id,
            club_id: slot.courts.club_id,
            court_id: slot.court_id,
            slot_id: slotId,
            creator_user_id: userId,
            gender_rule: genderRule,
            required_level: creator.level,
            join_deadline_at: joinDeadline.toISOString(),
            slots_total: 4,
            slots_filled: initialSlotsFilled,
            male_count: initialMaleCount,
            female_count: initialFemaleCount,
            status: 'OPEN'
        })
        .select()
        .single();

    if (eventError || !event) {
        throw new BadRequestError('Failed to create event');
    }

    // Update slot with event reference
    await supabase
        .from('court_slots')
        .update({ event_id: event.id })
        .eq('id', slotId);

    // Create participant records
    const participants = [
        {
            event_id: event.id,
            user_id: userId,
            status: 'ACTIVE' as const
        }
    ];

    if (partner) {
        participants.push({
            event_id: event.id,
            user_id: partner.id,
            status: 'ACTIVE' as const
        });
    }

    await supabase.from('event_participants').insert(participants);

    // Create PaymentIntent (creator pays for 1 or 2 slots)
    const paymentAmount = partner ? joinPrice * 2 : joinPrice;

    const paymentIntent = await createPaymentIntent({
        amount: paymentAmount,
        currency: price.currency,
        userId,
        eventId: event.id,
        description: `Public game at ${slot.courts.clubs.name} - ${slot.courts.name}`
    });

    // Create payment record
    await supabase.from('payments').insert({
        user_id: userId,
        event_id: event.id,
        amount: paymentAmount,
        currency: price.currency,
        status: 'REQUIRES_ACTION',
        stripe_payment_intent_id: paymentIntent.id
    });

    await createAuditLog({
        actor_user_id: userId,
        action: 'EVENT_CREATED',
        entity_type: 'event',
        entity_id: event.id,
        metadata: { gender_rule: genderRule, has_partner: !!partner }
    });

    logger.info(`Event created: ${event.id} by user ${userId}`);

    return { event, booking, paymentIntent };
}

/**
 * Join a public game
 */
export async function joinEvent(
    userId: string,
    eventId: string
): Promise<JoinEventResult> {
    // Get user
    const { data: user } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

    if (!user) {
        throw new NotFoundError('User not found');
    }

    // Lock event row FOR UPDATE
    const { data: event } = await supabase
        .from('events')
        .select('*, bookings!inner(*)')
        .eq('id', eventId)
        .single();

    if (!event) {
        throw new NotFoundError('Event not found');
    }

    // Validations
    if (event.status !== 'OPEN') {
        throw new ConflictError('Event is not open for joining');
    }

    const now = new Date();
    const joinDeadline = new Date(event.join_deadline_at);

    if (now > joinDeadline) {
        throw new BadRequestError('Join deadline has passed');
    }

    if (event.slots_filled >= 4) {
        throw new ConflictError('Event is full');
    }

    // Check skill level
    if (user.level !== event.required_level) {
        throw new ForbiddenError('Skill level does not match event requirement');
    }

    // Check if already joined
    const { data: existingParticipant } = await supabase
        .from('event_participants')
        .select('*')
        .eq('event_id', eventId)
        .eq('user_id', userId)
        .single();

    if (existingParticipant) {
        throw new ConflictError('Already joined this event');
    }

    // Gender validation
    if (event.gender_rule === 'SAME_GENDER') {
        const { data: creator } = await supabase
            .from('users')
            .select('gender')
            .eq('id', event.creator_user_id)
            .single();

        if (creator && user.gender !== creator.gender) {
            throw new ForbiddenError('Gender does not match event requirement');
        }
    } else if (event.gender_rule === 'MIXED') {
        // Check gender balance (max 2 of each gender)
        if (user.gender === 'MALE' && event.male_count >= 2) {
            throw new ConflictError('Maximum male participants reached');
        }
        if (user.gender === 'FEMALE' && event.female_count >= 2) {
            throw new ConflictError('Maximum female participants reached');
        }
    }

    // Calculate join price
    const joinPrice = calculateJoinPrice(event.bookings.price_total);

    // Create participant
    const { data: participant, error: participantError } = await supabase
        .from('event_participants')
        .insert({
            event_id: eventId,
            user_id: userId,
            status: 'ACTIVE'
        })
        .select()
        .single();

    if (participantError || !participant) {
        throw new BadRequestError('Failed to join event');
    }

    // Create PaymentIntent
    const paymentIntent = await createPaymentIntent({
        amount: joinPrice,
        currency: event.bookings.currency,
        userId,
        eventId,
        description: `Join public game at ${event.bookings.club_id}`
    });

    // Create payment record and link to participant
    const { data: payment } = await supabase
        .from('payments')
        .insert({
            user_id: userId,
            event_id: eventId,
            amount: joinPrice,
            currency: event.bookings.currency,
            status: 'REQUIRES_ACTION',
            stripe_payment_intent_id: paymentIntent.id
        })
        .select()
        .single();

    if (payment) {
        await supabase
            .from('event_participants')
            .update({ payment_id: payment.id })
            .eq('id', participant.id);
    }

    await createAuditLog({
        actor_user_id: userId,
        action: 'EVENT_JOINED',
        entity_type: 'event',
        entity_id: eventId,
        metadata: { participant_id: participant.id }
    });

    logger.info(`User ${userId} joined event ${eventId}`);

    return { participant, paymentIntent };
}

/**
 * Cancel participation in a public game
 */
export async function cancelParticipation(
    userId: string,
    eventId: string
): Promise<CancelParticipationResult> {
    // Get participant
    const { data: participant } = await supabase
        .from('event_participants')
        .select('*, events!inner(*)')
        .eq('event_id', eventId)
        .eq('user_id', userId)
        .eq('status', 'ACTIVE')
        .single();

    if (!participant) {
        throw new NotFoundError('Participation not found');
    }

    const event = participant.events;
    const startTime = new Date(event.join_deadline_at).getTime() + 24 * 60 * 60 * 1000;
    const now = Date.now();
    const refundEligible = now <= startTime - 24 * 60 * 60 * 1000;

    // Get user gender for counter update
    const { data: user } = await supabase
        .from('users')
        .select('gender')
        .eq('id', userId)
        .single();

    if (!user) {
        throw new NotFoundError('User not found');
    }

    // Update participant status
    await supabase
        .from('event_participants')
        .update({
            status: 'CANCELLED',
            cancelled_at: new Date().toISOString()
        })
        .eq('id', participant.id);

    // Decrement event counters
    const genderField = user.gender === 'MALE' ? 'male_count' : 'female_count';

    await supabase
        .from('events')
        .update({
            slots_filled: event.slots_filled - 1,
            [genderField]: event[genderField] - 1,
            status: 'OPEN' // Reopen if was confirmed
        })
        .eq('id', eventId);

    let refundAmount: number | undefined;

    // Process refund if eligible
    if (refundEligible && participant.payment_id) {
        const { data: payment } = await supabase
            .from('payments')
            .select('*')
            .eq('id', participant.payment_id)
            .eq('status', 'SUCCEEDED')
            .single();

        if (payment) {
            await createRefund(payment.stripe_payment_intent_id);
            refundAmount = payment.amount;
        }
    }

    await createAuditLog({
        actor_user_id: userId,
        action: 'EVENT_PARTICIPATION_CANCELLED',
        entity_type: 'event',
        entity_id: eventId,
        metadata: { refund_eligible: refundEligible, refund_amount: refundAmount }
    });

    return { refundIssued: refundEligible, refundAmount };
}

/**
 * Creator cancels and transfers ownership
 */
export async function creatorCancel(
    userId: string,
    eventId: string
): Promise<CreatorCancelResult> {
    const { data: event } = await supabase
        .from('events')
        .select('*')
        .eq('id', eventId)
        .eq('creator_user_id', userId)
        .single();

    if (!event) {
        throw new NotFoundError('Event not found or you are not the creator');
    }

    // Find earliest active participant
    const { data: participants } = await supabase
        .from('event_participants')
        .select('*')
        .eq('event_id', eventId)
        .eq('status', 'ACTIVE')
        .neq('user_id', userId)
        .order('joined_at', { ascending: true });

    if (!participants || participants.length === 0) {
        throw new BadRequestError('No other participants to transfer ownership to');
    }

    const newCreator = participants[0];

    // Cancel creator's participation
    const cancelResult = await cancelParticipation(userId, eventId);

    // Transfer ownership
    await supabase
        .from('events')
        .update({ creator_user_id: newCreator.user_id })
        .eq('id', eventId);

    await createAuditLog({
        actor_user_id: userId,
        action: 'EVENT_CREATOR_TRANSFERRED',
        entity_type: 'event',
        entity_id: eventId,
        metadata: { new_creator_id: newCreator.user_id }
    });

    return {
        newCreatorId: newCreator.user_id,
        refundIssued: cancelResult.refundIssued
    };
}

/**
 * Get available events for a user
 */
export async function getAvailableEvents(userId: string): Promise<Event[]> {
    const { data: user } = await supabase
        .from('users')
        .select('level, gender')
        .eq('id', userId)
        .single();

    if (!user) {
        throw new NotFoundError('User not found');
    }

    const { data: events } = await supabase
        .from('events')
        .select(`
      *,
      clubs:club_id(*),
      courts:court_id(*),
      bookings!inner(*)
    `)
        .eq('status', 'OPEN')
        .eq('required_level', user.level)
        .gte('join_deadline_at', new Date().toISOString())
        .order('join_deadline_at', { ascending: true });

    return events || [];
}
