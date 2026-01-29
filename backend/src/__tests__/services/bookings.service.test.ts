import {
  createPrivateBooking,
  cancelBooking,
  getUserBookings,
} from '../../bookings/bookings.service';
import { testSupabase, setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';
import {
  testUsers,
  testClubs,
  testCourts,
  testPricingRules,
  createTestSlot,
  createTestBooking,
  getFutureDate,
  getPastDate,
} from '../helpers/fixtures';
import { NotFoundError, ConflictError, BadRequestError } from '../../utils/errors';

// Mock Stripe
jest.mock('../../payments/stripe.service', () => ({
  createPaymentIntent: jest.fn().mockResolvedValue({
    id: 'pi_test_123',
    client_secret: 'pi_test_123_secret',
    amount: 4000,
    currency: 'eur',
    status: 'requires_payment_method',
  }),
}));

// Mock pricing service
jest.mock('../../payments/pricing.service', () => ({
  calculateSlotPrice: jest.fn().mockResolvedValue({
    amount: 4000,
    currency: 'EUR',
  }),
}));

// Mock audit
jest.mock('../../utils/audit', () => ({
  createAuditLog: jest.fn().mockResolvedValue(undefined),
}));

describe('Bookings Service', () => {
  let userId: string;
  let clubId: string;
  let courtId: string;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await resetDatabase();

    // Create test user
    const { data: user } = await testSupabase
      .from('users')
      .insert(testUsers.user1)
      .select()
      .single();
    userId = user.id;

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
    });
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('createPrivateBooking', () => {
    it('should create private booking for available slot', async () => {
      const startAt = getFutureDate(25); // 25 hours from now
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const result = await createPrivateBooking(userId, createdSlot.id);

      expect(result.booking).toBeDefined();
      expect(result.booking.type).toBe('PRIVATE');
      expect(result.booking.user_id).toBe(userId);
      expect(result.booking.status).toBe('PENDING_PAYMENT');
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
        createPrivateBooking(userId, createdSlot.id)
      ).rejects.toThrow(ConflictError);
    });

    it('should throw error when slot does not exist', async () => {
      await expect(
        createPrivateBooking(userId, '00000000-0000-0000-0000-000000000000')
      ).rejects.toThrow(NotFoundError);
    });

    it('should set slot status to HELD after booking creation', async () => {
      const startAt = getFutureDate(25);
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      await createPrivateBooking(userId, createdSlot.id);

      const { data: updatedSlot } = await testSupabase
        .from('court_slots')
        .select('status, hold_expires_at')
        .eq('id', createdSlot.id)
        .single();

      expect(updatedSlot?.status).toBe('HELD');
      expect(updatedSlot?.hold_expires_at).toBeDefined();
    });

    it('should prevent double booking of the same slot', async () => {
      const startAt = getFutureDate(25);
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      // First booking should succeed
      await createPrivateBooking(userId, createdSlot.id);

      // Second booking should fail
      await expect(
        createPrivateBooking(userId, createdSlot.id)
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('cancelBooking', () => {
    it('should cancel booking and issue refund when >= 24h before start', async () => {
      const startAt = getFutureDate(25); // 25 hours from now
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const { booking } = await createPrivateBooking(userId, createdSlot.id);

      // Create payment record
      await testSupabase.from('payments').insert({
        user_id: userId,
        booking_id: booking.id,
        amount: 4000,
        currency: 'EUR',
        status: 'SUCCEEDED',
        stripe_payment_intent_id: 'pi_test_123',
      });

      // Mock Stripe refund
      const Stripe = require('stripe');
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
      jest.spyOn(stripe.refunds, 'create').mockResolvedValue({
        id: 're_test_123',
        amount: 4000,
        status: 'succeeded',
      });

      const result = await cancelBooking(userId, booking.id);

      expect(result.refundIssued).toBe(true);
      expect(result.refundAmount).toBe(4000);

      // Check booking status
      const { data: updatedBooking } = await testSupabase
        .from('bookings')
        .select('status')
        .eq('id', booking.id)
        .single();

      expect(updatedBooking?.status).toBe('REFUNDED');

      // Check slot is released
      const { data: updatedSlot } = await testSupabase
        .from('court_slots')
        .select('status')
        .eq('id', createdSlot.id)
        .single();

      expect(updatedSlot?.status).toBe('AVAILABLE');
    });

    it('should cancel booking without refund when < 24h before start', async () => {
      const startAt = getFutureDate(12); // 12 hours from now
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const { booking } = await createPrivateBooking(userId, createdSlot.id);

      // Create payment record
      await testSupabase.from('payments').insert({
        user_id: userId,
        booking_id: booking.id,
        amount: 4000,
        currency: 'EUR',
        status: 'SUCCEEDED',
        stripe_payment_intent_id: 'pi_test_123',
      });

      const result = await cancelBooking(userId, booking.id);

      expect(result.refundIssued).toBe(false);
      expect(result.refundAmount).toBeUndefined();

      // Check booking status
      const { data: updatedBooking } = await testSupabase
        .from('bookings')
        .select('status')
        .eq('id', booking.id)
        .single();

      expect(updatedBooking?.status).toBe('CANCELLED');
    });

    it('should throw error when booking does not exist', async () => {
      await expect(
        cancelBooking(userId, '00000000-0000-0000-0000-000000000000')
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw error when user does not own booking', async () => {
      // Create another user
      const { data: otherUser } = await testSupabase
        .from('users')
        .insert(testUsers.user2)
        .select()
        .single();

      const startAt = getFutureDate(25);
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const { booking } = await createPrivateBooking(userId, createdSlot.id);

      // Try to cancel as different user
      await expect(
        cancelBooking(otherUser.id, booking.id)
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw error when booking already cancelled', async () => {
      const startAt = getFutureDate(25);
      const slot = createTestSlot(courtId, startAt, 'AVAILABLE');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const { booking } = await createPrivateBooking(userId, createdSlot.id);

      // Cancel once
      await cancelBooking(userId, booking.id);

      // Try to cancel again
      await expect(
        cancelBooking(userId, booking.id)
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('getUserBookings', () => {
    it('should return all bookings for user', async () => {
      const startAt1 = getFutureDate(25);
      const startAt2 = getFutureDate(50);

      const slot1 = createTestSlot(courtId, startAt1, 'AVAILABLE');
      const slot2 = createTestSlot(courtId, startAt2, 'AVAILABLE');

      const { data: createdSlot1 } = await testSupabase
        .from('court_slots')
        .insert(slot1)
        .select()
        .single();

      const { data: createdSlot2 } = await testSupabase
        .from('court_slots')
        .insert(slot2)
        .select()
        .single();

      const { booking: booking1 } = await createPrivateBooking(userId, createdSlot1.id);
      const { booking: booking2 } = await createPrivateBooking(userId, createdSlot2.id);

      const bookings = await getUserBookings(userId);

      expect(bookings.length).toBeGreaterThanOrEqual(2);
      expect(bookings.some(b => b.id === booking1.id)).toBe(true);
      expect(bookings.some(b => b.id === booking2.id)).toBe(true);
    });

    it('should return empty array when user has no bookings', async () => {
      const bookings = await getUserBookings(userId);
      expect(bookings).toEqual([]);
    });

    it('should return bookings ordered by start_at descending', async () => {
      const startAt1 = getFutureDate(25);
      const startAt2 = getFutureDate(50);

      const slot1 = createTestSlot(courtId, startAt1, 'AVAILABLE');
      const slot2 = createTestSlot(courtId, startAt2, 'AVAILABLE');

      const { data: createdSlot1 } = await testSupabase
        .from('court_slots')
        .insert(slot1)
        .select()
        .single();

      const { data: createdSlot2 } = await testSupabase
        .from('court_slots')
        .insert(slot2)
        .select()
        .single();

      await createPrivateBooking(userId, createdSlot1.id);
      await createPrivateBooking(userId, createdSlot2.id);

      const bookings = await getUserBookings(userId);

      // Most recent first (startAt2 is later)
      expect(new Date(bookings[0].start_at).getTime()).toBeGreaterThanOrEqual(
        new Date(bookings[1].start_at).getTime()
      );
    });
  });
});
