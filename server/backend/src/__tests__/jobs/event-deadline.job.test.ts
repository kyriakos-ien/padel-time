import { expireUnfilledEvents } from '../../jobs/event-deadline.job';
import { testSupabase, setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';
import { testUsers, testClubs, testCourts, createTestSlot, getFutureDate, getPastDate } from '../helpers/fixtures';

// Mock Stripe refund
jest.mock('../../payments/stripe.service', () => ({
  createRefund: jest.fn().mockResolvedValue({
    id: 're_test_123',
    status: 'succeeded',
  }),
}));

describe('Event Deadline Job', () => {
  let clubId: string;
  let courtId: string;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await resetDatabase();

    const { data: club } = await testSupabase
      .from('clubs')
      .insert(testClubs.club1)
      .select()
      .single();
    expect(club).toBeTruthy();
    clubId = club!.id;

    const { data: court } = await testSupabase
      .from('courts')
      .insert({ ...testCourts.court1, club_id: clubId })
      .select()
      .single();
    expect(court).toBeTruthy();
    courtId = court!.id;
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  it('should expire unfilled events past deadline', async () => {
    const startAt = getFutureDate(12); // 12 hours from now
    const slot = createTestSlot(courtId, startAt, 'RESERVED_PUBLIC');
    const joinDeadline = getPastDate(1); // Deadline passed 1 hour ago

    const { data: createdSlot } = await testSupabase
      .from('court_slots')
      .insert(slot)
      .select()
      .single();
    expect(createdSlot).toBeTruthy();

    const { data: user } = await testSupabase
      .from('users')
      .insert(testUsers.user1)
      .select()
      .single();
    expect(user).toBeTruthy();

    const { data: booking } = await testSupabase
      .from('bookings')
      .insert({
        type: 'PUBLIC_EVENT',
        user_id: user!.id,
        club_id: clubId,
        court_id: courtId,
        slot_id: createdSlot!.id,
        start_at: slot.start_at,
        end_at: slot.end_at,
        status: 'PENDING_PAYMENT',
        price_total: 4000,
        currency: 'EUR',
      })
      .select()
      .single();
    expect(booking).toBeTruthy();

    const { data: event } = await testSupabase
      .from('events')
      .insert({
        booking_id: booking!.id,
        club_id: clubId,
        court_id: courtId,
        slot_id: createdSlot!.id,
        creator_user_id: user!.id,
        gender_rule: 'MIXED',
        match_type: 'COMPETITIVE',
        required_level: 5,
        join_deadline_at: joinDeadline.toISOString(),
        slots_total: 4,
        slots_filled: 1, // Not filled
        male_count: 1,
        female_count: 0,
        status: 'OPEN',
      })
      .select()
      .single();
    expect(event).toBeTruthy();

    // Create payment for creator
    await testSupabase.from('payments').insert({
      user_id: user!.id,
      event_id: event!.id,
      amount: 1000,
      currency: 'EUR',
      status: 'SUCCEEDED',
      stripe_payment_intent_id: 'pi_test_123',
    });

    await expireUnfilledEvents();

    // Check event is expired
    const { data: updatedEvent } = await testSupabase
      .from('events')
      .select('status')
      .eq('id', event!.id)
      .single();

    expect(updatedEvent?.status).toBe('EXPIRED');

    // Check booking is expired
    const { data: updatedBooking } = await testSupabase
      .from('bookings')
      .select('status')
      .eq('id', booking!.id)
      .single();

    expect(updatedBooking?.status).toBe('EXPIRED');

    // Check slot is released
    const { data: updatedSlot } = await testSupabase
      .from('court_slots')
      .select('status')
      .eq('id', createdSlot!.id)
      .single();

    expect(updatedSlot?.status).toBe('AVAILABLE');
  });

  it('should not expire events before deadline', async () => {
    const startAt = getFutureDate(25);
    const slot = createTestSlot(courtId, startAt, 'RESERVED_PUBLIC');
    const joinDeadline = getFutureDate(1); // Deadline in 1 hour

    const { data: createdSlot } = await testSupabase
      .from('court_slots')
      .insert(slot)
      .select()
      .single();
    expect(createdSlot).toBeTruthy();

    const { data: user } = await testSupabase
      .from('users')
      .insert(testUsers.user1)
      .select()
      .single();
    expect(user).toBeTruthy();

    const { data: booking } = await testSupabase
      .from('bookings')
      .insert({
        type: 'PUBLIC_EVENT',
        user_id: user!.id,
        club_id: clubId,
        court_id: courtId,
        slot_id: createdSlot!.id,
        start_at: slot.start_at,
        end_at: slot.end_at,
        status: 'PENDING_PAYMENT',
        price_total: 4000,
        currency: 'EUR',
      })
      .select()
      .single();
    expect(booking).toBeTruthy();

    const { data: event } = await testSupabase
      .from('events')
      .insert({
        booking_id: booking!.id,
        club_id: clubId,
        court_id: courtId,
        slot_id: createdSlot!.id,
        creator_user_id: user!.id,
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
    expect(event).toBeTruthy();

    await expireUnfilledEvents();

    // Check event is still OPEN
    const { data: updatedEvent } = await testSupabase
      .from('events')
      .select('status')
      .eq('id', event!.id)
      .single();

    expect(updatedEvent?.status).toBe('OPEN');
  });
});
