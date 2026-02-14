import Stripe from 'stripe';
import supabase from '../db/client';
import { Event, EventParticipant, Booking, GenderRule, MatchType, ParticipantTeam } from '../types/database';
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
    matchType: MatchType,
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

    // Calculate price (based on slot duration)
    const slotEndTime = new Date(slot.end_at);
    const durationMinutes = Math.round((slotEndTime.getTime() - startTime.getTime()) / (1000 * 60));

    const price = await calculateSlotPrice(
        slot.courts.club_id,
        slot.court_id,
        startTime,
        durationMinutes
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
            match_type: matchType,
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

    // Create participant records (creator always on TEAM1)
    const participants: Array<{
        event_id: string;
        user_id: string;
        team: ParticipantTeam;
        status: 'ACTIVE';
    }> = [
        {
            event_id: event.id,
            user_id: userId,
            team: 'TEAM1',
            status: 'ACTIVE'
        }
    ];

    if (partner) {
        // Partner joins same team as creator (TEAM1)
        participants.push({
            event_id: event.id,
            user_id: partner.id,
            team: 'TEAM1',
            status: 'ACTIVE'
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
    eventId: string,
    team: ParticipantTeam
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

    // Check skill level - allow users within ±2 levels to join
    // This provides flexibility while still maintaining some skill-based matching
    const levelDiff = Math.abs(user.level - event.required_level);
    if (levelDiff > 2) {
        throw new ForbiddenError(`Skill level does not match event requirement (required: ${event.required_level}, yours: ${user.level})`);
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

    // Create participant with chosen team
    const { data: participant, error: participantError } = await supabase
        .from('event_participants')
        .insert({
            event_id: eventId,
            user_id: userId,
            team: team,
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
 * Switch team for a participant
 */
export async function switchTeam(
    userId: string,
    eventId: string
): Promise<{ newTeam: ParticipantTeam }> {
    // Get the event
    const { data: event } = await supabase
        .from('events')
        .select('*')
        .eq('id', eventId)
        .single();

    if (!event) {
        throw new NotFoundError('Event not found');
    }

    // Check event is still open (not full, not started)
    if (event.status !== 'OPEN') {
        throw new ConflictError('Cannot switch team - event is no longer open');
    }

    if (event.slots_filled >= 4) {
        throw new ConflictError('Cannot switch team - event is full');
    }

    // Get participant
    const { data: participant } = await supabase
        .from('event_participants')
        .select('*')
        .eq('event_id', eventId)
        .eq('user_id', userId)
        .eq('status', 'ACTIVE')
        .single();

    if (!participant) {
        throw new NotFoundError('You are not a participant in this event');
    }

    // Toggle team
    const newTeam: ParticipantTeam = participant.team === 'TEAM1' ? 'TEAM2' : 'TEAM1';

    // Update participant's team
    const { error: updateError } = await supabase
        .from('event_participants')
        .update({ team: newTeam })
        .eq('id', participant.id);

    if (updateError) {
        throw new BadRequestError('Failed to switch team');
    }

    await createAuditLog({
        actor_user_id: userId,
        action: 'EVENT_TEAM_SWITCHED',
        entity_type: 'event',
        entity_id: eventId,
        metadata: { from_team: participant.team, to_team: newTeam }
    });

    logger.info(`User ${userId} switched from ${participant.team} to ${newTeam} in event ${eventId}`);

    return { newTeam };
}

/**
 * Confirm payment for joining an event
 * Called by frontend after Stripe payment succeeds
 * Updates event counters and confirms participant
 */
export async function confirmJoinPayment(
    userId: string,
    eventId: string,
    paymentIntentId: string
): Promise<{ success: boolean; event: Event }> {
    // Find the payment record
    const { data: payment } = await supabase
        .from('payments')
        .select('*')
        .eq('stripe_payment_intent_id', paymentIntentId)
        .eq('user_id', userId)
        .eq('event_id', eventId)
        .single();

    if (!payment) {
        throw new NotFoundError('Payment not found');
    }

    // Check if already processed
    if (payment.status === 'SUCCEEDED') {
        // Already processed, just return the event
        const { data: event } = await supabase
            .from('events')
            .select('*')
            .eq('id', eventId)
            .single();

        return { success: true, event: event! };
    }

    // Update payment status
    await supabase
        .from('payments')
        .update({ status: 'SUCCEEDED' })
        .eq('id', payment.id);

    // Get event
    const { data: event } = await supabase
        .from('events')
        .select('*')
        .eq('id', eventId)
        .single();

    if (!event) {
        throw new NotFoundError('Event not found');
    }

    // Get participant and user gender
    const { data: participant } = await supabase
        .from('event_participants')
        .select('*, users!inner(gender)')
        .eq('event_id', eventId)
        .eq('user_id', userId)
        .eq('status', 'ACTIVE')
        .single();

    if (!participant) {
        throw new NotFoundError('Participant not found');
    }

    // Increment event counters
    const genderField = (participant as any).users.gender === 'MALE' ? 'male_count' : 'female_count';
    const newSlotsFilled = event.slots_filled + 1;

    const updateData: any = {
        slots_filled: newSlotsFilled,
        [genderField]: event[genderField] + 1
    };

    // Check if event is now full
    if (newSlotsFilled === 4) {
        updateData.status = 'CONFIRMED';

        // Also confirm the booking
        await supabase
            .from('bookings')
            .update({ status: 'CONFIRMED' })
            .eq('id', event.booking_id);

        // Update slot to BOOKED
        await supabase
            .from('court_slots')
            .update({ status: 'BOOKED' })
            .eq('id', event.slot_id);
    }

    const { data: updatedEvent } = await supabase
        .from('events')
        .update(updateData)
        .eq('id', eventId)
        .select()
        .single();

    await createAuditLog({
        actor_user_id: userId,
        action: 'EVENT_PAYMENT_CONFIRMED',
        entity_type: 'event',
        entity_id: eventId,
        metadata: { payment_intent_id: paymentIntentId, slots_filled: newSlotsFilled }
    });

    logger.info(`Payment confirmed for user ${userId} joining event ${eventId}`);

    return { success: true, event: updatedEvent! };
}

/**
 * Get available events for a user
 * Returns ALL open events with slot, creator, and participant info
 * No skill level filtering - shows all available open games
 */
export async function getAvailableEvents(userId: string): Promise<Array<Event & {
    slot?: any;
    creator?: any;
    participants?: EventParticipant[];
}>> {
    // Fetch all open events (no skill level filter)
    const { data: events } = await supabase
        .from('events')
        .select(`
            *,
            clubs:club_id(*),
            courts:court_id(*),
            bookings!inner(*),
            creator:creator_user_id(id, first_name, last_name, level, gender)
        `)
        .eq('status', 'OPEN')
        .gte('join_deadline_at', new Date().toISOString())
        .order('join_deadline_at', { ascending: true });

    if (!events || events.length === 0) {
        return [];
    }

    // Get slot data for each event
    const slotIds = [...new Set(events.map(e => e.slot_id).filter(Boolean))];
    let slotsMap = new Map();

    if (slotIds.length > 0) {
        const { data: slots } = await supabase
            .from('court_slots')
            .select('*')
            .in('id', slotIds);

        slotsMap = new Map(slots?.map(s => [s.id, s]) || []);
    }

    // Get participants for each event
    const eventIds = events.map(e => e.id);
    const { data: allParticipants } = await supabase
        .from('event_participants')
        .select(`
            *,
            user:user_id(id, first_name, last_name, level, gender)
        `)
        .in('event_id', eventIds)
        .eq('status', 'ACTIVE');

    const participantsMap = new Map<string, EventParticipant[]>();
    for (const p of allParticipants || []) {
        const list = participantsMap.get(p.event_id) || [];
        list.push(p);
        participantsMap.set(p.event_id, list);
    }

    // Combine events with slot and participant data
    return events.map(event => ({
        ...event,
        slot: slotsMap.get(event.slot_id),
        participants: participantsMap.get(event.id) || []
    }));
}

/**
 * Get a single event by ID
 * Used for viewing event details (including open events user hasn't joined yet)
 * Returns event with slot, creator, participants, club, and court info
 */
export async function getEventById(eventId: string): Promise<(Event & {
    slot?: any;
    creator?: any;
    participants?: EventParticipant[];
    clubs?: any;
    courts?: any;
}) | null> {
    const { data: event } = await supabase
        .from('events')
        .select(`
            *,
            clubs:club_id(*),
            courts:court_id(*),
            bookings!inner(*),
            creator:creator_user_id(id, first_name, last_name, level, gender)
        `)
        .eq('id', eventId)
        .single();

    if (!event) {
        return null;
    }

    // Get slot data
    const { data: slot } = await supabase
        .from('court_slots')
        .select('*')
        .eq('id', event.slot_id)
        .single();

    // Get participants with user details
    const { data: participants } = await supabase
        .from('event_participants')
        .select(`
            *,
            user:user_id(id, first_name, last_name, level, gender)
        `)
        .eq('event_id', eventId)
        .eq('status', 'ACTIVE');

    return {
        ...event,
        slot,
        participants: participants || []
    };
}

/**
 * Get event requiring score submission (most recent ended event where user is creator)
 * Returns event with participants, slot info, and club details
 */
export async function getEventRequiringScore(userId: string): Promise<(Event & {
    bookings?: Booking & { court_slots?: any };
    participants?: EventParticipant[];
    clubs?: any;
    courts?: any;
    match_result?: any;
    submission_deadline?: string;
    deadline_passed?: boolean;
}) | null> {
    const now = new Date();
    const nowISO = now.toISOString();

    // First, get all CONFIRMED events where user is creator
    const { data: events, error: eventsError } = await supabase
        .from('events')
        .select(`
            *,
            bookings!inner(*),
            clubs:club_id(*),
            courts:court_id(*)
        `)
        .eq('creator_user_id', userId)
        .eq('status', 'CONFIRMED');

    if (eventsError) {
        logger.error('Failed to fetch events requiring score', eventsError);
        return null;
    }

    if (!events || events.length === 0) {
        return null;
    }

    // Get slot end times for each event and filter by ended matches
    const eventsWithSlots = await Promise.all(events.map(async (event) => {
        const { data: slot } = await supabase
            .from('court_slots')
            .select('*')
            .eq('id', event.slot_id)
            .single();

        return { event, slot };
    }));

    // Filter events where match has ended, sort by most recent
    const endedEvents = eventsWithSlots
        .filter(({ slot }) => slot && new Date(slot.end_at) < now)
        .sort((a, b) => {
            const aEnd = new Date(a.slot!.end_at).getTime();
            const bEnd = new Date(b.slot!.end_at).getTime();
            return bEnd - aEnd; // Most recent first
        });

    // Check each ended event for match result
    for (const { event, slot } of endedEvents) {
        const { data: matchResult } = await supabase
            .from('match_results')
            .select('id')
            .eq('event_id', event.id)
            .single();

        if (!matchResult && slot) {
            // This event needs a score submission
            const matchEndTime = new Date(slot.end_at);
            const submissionDeadline = new Date(matchEndTime.getTime() + 24 * 60 * 60 * 1000);
            const deadlinePassed = now > submissionDeadline;

            // Get participants with user details
            const { data: participants } = await supabase
                .from('event_participants')
                .select(`
                    *,
                    users:user_id(id, first_name, last_name, level, gender)
                `)
                .eq('event_id', event.id)
                .eq('status', 'ACTIVE');

            return {
                ...event,
                bookings: event.bookings ? { ...event.bookings, court_slots: slot } : undefined,
                participants: participants || [],
                submission_deadline: submissionDeadline.toISOString(),
                deadline_passed: deadlinePassed
            };
        }
    }

    return null;
}

/**
 * Get user's events (as creator or participant)
 * Returns events with match result status and submission requirements
 */
export async function getMyEvents(userId: string): Promise<Array<Event & {
    bookings?: Booking & { court_slots?: any };
    participants?: EventParticipant[];
    clubs?: any;
    courts?: any;
    match_result?: any;
    is_creator?: boolean;
    requires_score_submission?: boolean;
    submission_deadline?: string;
    deadline_passed?: boolean;
}>> {
    const now = new Date();

    // Get events where user is creator
    const { data: createdEvents } = await supabase
        .from('events')
        .select(`
            *,
            bookings!inner(*),
            clubs:club_id(*),
            courts:court_id(*)
        `)
        .eq('creator_user_id', userId);

    // Get events where user is participant (but not creator)
    const { data: participantRecords } = await supabase
        .from('event_participants')
        .select('event_id')
        .eq('user_id', userId)
        .eq('status', 'ACTIVE');

    const participantEventIds = participantRecords?.map(p => p.event_id) || [];

    let participatedEvents: any[] = [];
    if (participantEventIds.length > 0) {
        const { data: events } = await supabase
            .from('events')
            .select(`
                *,
                bookings!inner(*),
                clubs:club_id(*),
                courts:court_id(*)
            `)
            .in('id', participantEventIds)
            .neq('creator_user_id', userId); // Exclude events where user is also creator

        if (events) {
            participatedEvents = events;
        }
    }

    // Get all unique slot IDs from events
    const allEventsList = [...(createdEvents || []), ...participatedEvents];
    const slotIds = [...new Set(allEventsList.map(e => e.slot_id).filter(Boolean))];

    let slotsMap = new Map();
    if (slotIds.length > 0) {
        const { data: slots } = await supabase
            .from('court_slots')
            .select('*')
            .in('id', slotIds);

        slotsMap = new Map(slots?.map(s => [s.id, s]) || []);
    }

    // Combine and enrich events with slot data
    const allEvents = [
        ...(createdEvents || []).map(e => ({
            ...e,
            is_creator: true,
            slot: slotsMap.get(e.slot_id)
        })),
        ...participatedEvents.map(e => ({
            ...e,
            is_creator: false,
            slot: slotsMap.get(e.slot_id)
        }))
    ].sort((a, b) => {
        const aEnd = a.slot ? new Date(a.slot.end_at).getTime() : 0;
        const bEnd = b.slot ? new Date(b.slot.end_at).getTime() : 0;
        return bEnd - aEnd; // Descending order (most recent first)
    });

    // Enrich each event with match result and submission requirements
    const enrichedEvents = await Promise.all(allEvents.map(async (event: any) => {
        // Get match result if exists
        const { data: matchResult } = await supabase
            .from('match_results')
            .select('*')
            .eq('event_id', event.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .single();

        // Get participants
        const { data: participants } = await supabase
            .from('event_participants')
            .select(`
                *,
                users:user_id(id, first_name, last_name, level, gender)
            `)
            .eq('event_id', event.id)
            .eq('status', 'ACTIVE');

        const slot = event.slot;
        const matchEndTime = slot ? new Date(slot.end_at) : null;
        const matchEnded = matchEndTime ? now > matchEndTime : false;

        let requiresScoreSubmission = false;
        let submissionDeadline: string | undefined;
        let deadlinePassed = false;

        if (event.is_creator && event.status === 'CONFIRMED' && matchEnded && !matchResult) {
            if (matchEndTime) {
                const deadline = new Date(matchEndTime.getTime() + 24 * 60 * 60 * 1000);
                submissionDeadline = deadline.toISOString();
                deadlinePassed = now > deadline;
                requiresScoreSubmission = true;
            }
        }

        return {
            ...event,
            bookings: event.bookings ? { ...event.bookings, court_slots: slot } : undefined,
            participants: participants || [],
            match_result: matchResult || null,
            requires_score_submission: requiresScoreSubmission,
            submission_deadline: submissionDeadline,
            deadline_passed: deadlinePassed
        };
    }));

    return enrichedEvents;
}
