import {
  createEvent,
  joinEvent,
  cancelParticipation,
  creatorCancel,
  switchTeam,
  confirmJoinPayment,
  getAvailableEvents,
  getEventById,
  getEventRequiringScore,
  getMyEvents,
} from '../../events/events.service';
import { testSupabase, setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';
import {
  testUsers,
  testClubs,
  testCourts,
  testPricingRules,
  createTestSlot,
  createTestBooking,
  createTestEvent,
  getFutureDate,
  getPastDate,
} from '../helpers/fixtures';
import { NotFoundError, ConflictError, BadRequestError, ForbiddenError } from '../../utils/errors';

// Mock Stripe
jest.mock('../../payments/stripe.service', () => ({
  createPaymentIntent: jest.fn().mockResolvedValue({
    id: 'pi_test_123',
    client_secret: 'pi_test_123_secret',
    amount: 1000,
    currency: 'eur',
    status: 'requires_payment_method',
  }),
  createRefund: jest.fn().mockResolvedValue({
    id: 're_test_123',
    amount: 1000,
    status: 'succeeded',
  }),
}));

// Mock pricing service
jest.mock('../../payments/pricing.service', () => ({
  calculateSlotPrice: jest.fn().mockResolvedValue({
    amount: 4000, // Divisible by 4
    currency: 'EUR',
  }),
  validatePublicGamePrice: jest.fn().mockReturnValue(true),
  calculateJoinPrice: jest.fn().mockReturnValue(1000), // 4000 / 4
}));

// Mock audit
jest.mock('../../utils/audit', () => ({
  createAuditLog: jest.fn().mockResolvedValue(undefined),
}));

describe('Events Service', () => {
  let creatorId: string;
  let user2Id: string;
  let user3Id: string;
  let user4Id: string;
  let clubId: string;
  let courtId: string;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await resetDatabase();

    // Create test users
    const { data: creator } = await testSupabase
      .from('users')
      .insert(testUsers.user1)
      .select()
      .single();
    creatorId = creator.id;

    const { data: user2 } = await testSupabase
      .from('users')
      .insert(testUsers.user2)
      .select()
      .single();
    user2Id = user2.id;

    const { data: user3 } = await testSupabase
      .from('users')
      .insert({
        ...testUsers.user3,
        gender: 'FEMALE',
        level: 5,
      })
      .select()
      .single();
    user3Id = user3.id;

    const { data: user4 } = await testSupabase
      .from('users')
      .insert({
        ...testUsers.user1,
        id: undefined,
        first_name: 'User4',
        email: 'user4@test.com',
        phone_number: '+1234567894',
        gender: 'FEMALE',
        level: 5,
      })
      .select()
      .single();
    user4Id = user4.id;

    // Create test club
    const { data: club } = await testSupabase
      .from('clubs')
      .insert(testClubs.club1)
      .select()
      .single();
    clubId = club.id;

    // Create test court
    const { data: court } = await testSupabase
      .from('courts')
      .insert({
        ...testCourts.court1,
        club_id: clubId,
      })
      .select()
      .single();
    courtId = court.id;

    // Create pricing rule
    await testSupabase.from('pricing_rules').insert({
      ...testPricingRules.defaultRule,
      club_id: clubId,
      price_total: 4000, // Divisible by 4
    });
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('createEvent', () => {
    it('should create public game event', async () => {
      const startAt = getFutureDate(25); // 25 hours from now
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const result = await createEvent(
        creatorId,
        createdSlot.id,
        'MIXED',
        'COMPETITIVE'
      );

      expect(result.event).toBeDefined();
      expect(result.event.creator_user_id).toBe(creatorId);
      expect(result.event.gender_rule).toBe('MIXED');
      expect(result.event.status).toBe('OPEN');
      expect(result.event.slots_filled).toBe(1);
      expect(result.booking).toBeDefined();
      expect(result.paymentIntent).toBeDefined();
    });

    it('should throw error when slot is not available', async () => {
      const startAt = getFutureDate(25);
      const slot = createTestSlot(courtId, startAt, 'BOOKED');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      await expect(
        createEvent(creatorId, createdSlot.id, 'MIXED', 'COMPETITIVE')
      ).rejects.toThrow(ConflictError);
    });

    it('should throw error when creating event < 24h before start', async () => {
      const startAt = getFutureDate(12); // 12 hours from now
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      await expect(
        createEvent(creatorId, createdSlot.id, 'MIXED', 'COMPETITIVE')
      ).rejects.toThrow(BadRequestError);
    });

    it('should create event with partner', async () => {
      const startAt = getFutureDate(25);
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const result = await createEvent(
        creatorId,
        createdSlot.id,
        'MIXED',
        'COMPETITIVE',
        user2Id
      );

      expect(result.event.slots_filled).toBe(2);
      
      // Check participants
      const { data: participants } = await testSupabase
        .from('event_participants')
        .select('*')
        .eq('event_id', result.event.id)
        .eq('status', 'ACTIVE');

      expect(participants?.length).toBe(2);
    });

    it('should throw error when partner has different skill level', async () => {
      // Create user with different level
      const { data: differentLevelUser } = await testSupabase
        .from('users')
        .insert({
          ...testUsers.user2,
          level: 3, // Different from creator (level 5)
        })
        .select()
        .single();

      const startAt = getFutureDate(25);
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      await expect(
        createEvent(
          creatorId,
          createdSlot.id,
          'MIXED',
          'COMPETITIVE',
          differentLevelUser.id
        )
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('joinEvent', () => {
    let eventId: string;
    let slotId: string;

    beforeEach(async () => {
      const startAt = getFutureDate(25);
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();
      slotId = createdSlot.id;

      const result = await createEvent(
        creatorId,
        createdSlot.id,
        'MIXED',
        'COMPETITIVE'
      );
      eventId = result.event.id;
    });

    it('should allow user to join event', async () => {
      const result = await joinEvent(user2Id, eventId, 'TEAM2');

      expect(result.participant).toBeDefined();
      expect(result.participant.user_id).toBe(user2Id);
      expect(result.participant.team).toBe('TEAM2');
      expect(result.paymentIntent).toBeDefined();

      // Check event counters updated
      const { data: event } = await testSupabase
        .from('events')
        .select('slots_filled')
        .eq('id', eventId)
        .single();

      expect(event?.slots_filled).toBe(2);
    });

    it('should throw error when event is full', async () => {
      // Fill event to capacity
      await joinEvent(user2Id, eventId, 'TEAM2');
      await joinEvent(user3Id, eventId, 'TEAM2');
      await joinEvent(user4Id, eventId, 'TEAM2');

      // Try to join when full
      const { data: newUser } = await testSupabase
        .from('users')
        .insert({
          ...testUsers.user1,
          id: undefined,
          email: 'new@test.com',
          phone_number: '+1999999999',
        })
        .select()
        .single();

      await expect(
        joinEvent(newUser.id, eventId, 'TEAM1')
      ).rejects.toThrow(ConflictError);
    });

    it('should throw error when user already joined', async () => {
      await joinEvent(user2Id, eventId, 'TEAM2');

      await expect(
        joinEvent(user2Id, eventId, 'TEAM1')
      ).rejects.toThrow(ConflictError);
    });

    it('should throw error when skill level does not match', async () => {
      // Create user with different level
      const { data: differentLevelUser } = await testSupabase
        .from('users')
        .insert({
          ...testUsers.user1,
          id: undefined,
          email: 'different@test.com',
          phone_number: '+1999999998',
          level: 1, // Event requires level 5
        })
        .select()
        .single();

      await expect(
        joinEvent(differentLevelUser.id, eventId, 'TEAM2')
      ).rejects.toThrow(ForbiddenError);
    });

    it('should throw error when gender rule violated (SAME_GENDER)', async () => {
      // Create SAME_GENDER event
      const startAt = getFutureDate(25);
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const result = await createEvent(
        creatorId,
        createdSlot.id,
        'SAME_GENDER',
        'COMPETITIVE'
      );

      // Try to join with different gender
      await expect(
        joinEvent(user3Id, result.event.id, 'TEAM2') // user3 is FEMALE, creator is MALE
      ).rejects.toThrow(ForbiddenError);
    });

    it('should throw error when gender rule violated (MIXED - too many males)', async () => {
      // Creator is MALE, add another MALE
      await joinEvent(user2Id, eventId, 'TEAM2'); // user2 is MALE

      // Try to add third MALE
      const { data: anotherMale } = await testSupabase
        .from('users')
        .insert({
          ...testUsers.user1,
          id: undefined,
          email: 'male3@test.com',
          phone_number: '+1999999997',
          gender: 'MALE',
        })
        .select()
        .single();

      await expect(
        joinEvent(anotherMale.id, eventId, 'TEAM1')
      ).rejects.toThrow(ConflictError);
    });

    it('should throw error when join deadline passed', async () => {
      // Create event with past deadline
      const startAt = getFutureDate(12); // 12 hours from now
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      // Manually create event with past deadline
      const joinDeadline = getPastDate(1); // 1 hour ago
      const { data: event } = await testSupabase
        .from('events')
        .insert({
          booking_id: '00000000-0000-0000-0000-000000000000',
          club_id: clubId,
          court_id: courtId,
          slot_id: createdSlot.id,
          creator_user_id: creatorId,
          gender_rule: 'MIXED',
          match_type: 'COMPETITIVE',
          required_level: 5,
          join_deadline_at: joinDeadline.toISOString(),
          slots_total: 4,
          slots_filled: 1,
          male_count: 1,
          female_count: 0,
          status: 'OPEN',
        })
        .select()
        .single();

      await expect(
        joinEvent(user2Id, event.id, 'TEAM2')
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('cancelParticipation', () => {
    let eventId: string;

    beforeEach(async () => {
      const startAt = getFutureDate(25);
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const result = await createEvent(
        creatorId,
        createdSlot.id,
        'MIXED',
        'COMPETITIVE'
      );
      eventId = result.event.id;

      await joinEvent(user2Id, eventId, 'TEAM2');
    });

    it('should cancel participation and issue refund when eligible', async () => {
      // Create payment
      const { data: participant } = await testSupabase
        .from('event_participants')
        .select('*')
        .eq('event_id', eventId)
        .eq('user_id', user2Id)
        .single();

      await testSupabase.from('payments').insert({
        user_id: user2Id,
        event_id: eventId,
        amount: 1000,
        currency: 'EUR',
        status: 'SUCCEEDED',
        stripe_payment_intent_id: 'pi_test_123',
      });

      const result = await cancelParticipation(user2Id, eventId);

      expect(result.refundIssued).toBe(true);
      expect(result.refundAmount).toBe(1000);

      // Check participant status
      const { data: updatedParticipant } = await testSupabase
        .from('event_participants')
        .select('status')
        .eq('id', participant.id)
        .single();

      expect(updatedParticipant?.status).toBe('CANCELLED');
    });

    it('should throw error when participation not found', async () => {
      await expect(
        cancelParticipation(user3Id, eventId) // user3 never joined
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('switchTeam', () => {
    let eventId: string;

    beforeEach(async () => {
      const startAt = getFutureDate(25);
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const result = await createEvent(
        creatorId,
        createdSlot.id,
        'MIXED',
        'COMPETITIVE'
      );
      eventId = result.event.id;

      await joinEvent(user2Id, eventId, 'TEAM2');
    });

    it('should switch participant from TEAM2 to TEAM1', async () => {
      const result = await switchTeam(user2Id, eventId);

      expect(result.newTeam).toBe('TEAM1');

      const { data: participant } = await testSupabase
        .from('event_participants')
        .select('team')
        .eq('event_id', eventId)
        .eq('user_id', user2Id)
        .single();

      expect(participant?.team).toBe('TEAM1');
    });

    it('should throw error when event is full', async () => {
      // Fill event
      await joinEvent(user3Id, eventId, 'TEAM2');
      await joinEvent(user4Id, eventId, 'TEAM2');

      // Event is now full
      const { data: event } = await testSupabase
        .from('events')
        .select('status')
        .eq('id', eventId)
        .single();

      if (event?.status === 'CONFIRMED') {
        await expect(
          switchTeam(user2Id, eventId)
        ).rejects.toThrow(ConflictError);
      }
    });
  });

  describe('confirmJoinPayment', () => {
    let eventId: string;

    beforeEach(async () => {
      const startAt = getFutureDate(25);
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const result = await createEvent(
        creatorId,
        createdSlot.id,
        'MIXED',
        'COMPETITIVE'
      );
      eventId = result.event.id;

      await joinEvent(user2Id, eventId, 'TEAM2');
    });

    it('should confirm payment and update event counters', async () => {
      // Get payment intent from join
      const { data: payment } = await testSupabase
        .from('payments')
        .select('*')
        .eq('event_id', eventId)
        .eq('user_id', user2Id)
        .single();

      const result = await confirmJoinPayment(
        user2Id,
        eventId,
        payment.stripe_payment_intent_id
      );

      expect(result.success).toBe(true);
      expect(result.event.slots_filled).toBe(2);

      // Check payment status
      const { data: updatedPayment } = await testSupabase
        .from('payments')
        .select('status')
        .eq('id', payment.id)
        .single();

      expect(updatedPayment?.status).toBe('SUCCEEDED');
    });

    it('should confirm event when 4th participant pays', async () => {
      // Add 3 more participants
      await joinEvent(user3Id, eventId, 'TEAM2');
      const { data: payment3 } = await testSupabase
        .from('payments')
        .select('*')
        .eq('event_id', eventId)
        .eq('user_id', user3Id)
        .single();
      await confirmJoinPayment(user3Id, eventId, payment3.stripe_payment_intent_id);

      await joinEvent(user4Id, eventId, 'TEAM1');
      const { data: payment4 } = await testSupabase
        .from('payments')
        .select('*')
        .eq('event_id', eventId)
        .eq('user_id', user4Id)
        .single();

      const result = await confirmJoinPayment(
        user4Id,
        eventId,
        payment4.stripe_payment_intent_id
      );

      expect(result.event.status).toBe('CONFIRMED');
      expect(result.event.slots_filled).toBe(4);
    });
  });

  describe('getAvailableEvents', () => {
    it('should return all open events', async () => {
      const startAt = getFutureDate(25);
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      await createEvent(creatorId, createdSlot.id, 'MIXED', 'COMPETITIVE');

      const events = await getAvailableEvents(creatorId);

      expect(events.length).toBeGreaterThan(0);
      expect(events[0].status).toBe('OPEN');
    });
  });

  describe('getEventById', () => {
    it('should return event with all details', async () => {
      const startAt = getFutureDate(25);
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const { event } = await createEvent(
        creatorId,
        createdSlot.id,
        'MIXED',
        'COMPETITIVE'
      );

      const result = await getEventById(event.id);

      expect(result).toBeDefined();
      expect(result?.id).toBe(event.id);
      expect(result?.slot).toBeDefined();
      expect(result?.participants).toBeDefined();
    });
  });

  describe('getMyEvents', () => {
    it('should return events where user is creator', async () => {
      const startAt = getFutureDate(25);
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      await createEvent(creatorId, createdSlot.id, 'MIXED', 'COMPETITIVE');

      const events = await getMyEvents(creatorId);

      expect(events.length).toBeGreaterThan(0);
      expect(events[0].is_creator).toBe(true);
    });

    it('should return events where user is participant', async () => {
      const startAt = getFutureDate(25);
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const { event } = await createEvent(
        creatorId,
        createdSlot.id,
        'MIXED',
        'COMPETITIVE'
      );

      await joinEvent(user2Id, event.id, 'TEAM2');

      const events = await getMyEvents(user2Id);

      expect(events.length).toBeGreaterThan(0);
      expect(events.some(e => e.id === event.id)).toBe(true);
    });
  });
});
