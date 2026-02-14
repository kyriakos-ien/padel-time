import { releaseExpiredHolds } from '../../jobs/hold-expiry.job';
import { testSupabase, setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';
import { testUsers, testClubs, testCourts, createTestSlot, getFutureDate, getPastDate } from '../helpers/fixtures';

describe('Hold Expiry Job', () => {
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

  it('should release expired HELD slots', async () => {
    // Create expired HELD slot
    const expiredSlot = createTestSlot(courtId, getFutureDate(25), 'HELD');
    expiredSlot.hold_expires_at = getPastDate(1).toISOString(); // Expired 1 hour ago

    const { data: slot } = await testSupabase
      .from('court_slots')
      .insert(expiredSlot)
      .select()
      .single();
    expect(slot).toBeTruthy();

    // Create booking with PENDING_PAYMENT status
    const { data: user } = await testSupabase
      .from('users')
      .insert(testUsers.user1)
      .select()
      .single();
    expect(user).toBeTruthy();

    const { data: booking } = await testSupabase
      .from('bookings')
      .insert({
        type: 'PRIVATE',
        user_id: user!.id,
        club_id: clubId,
        court_id: courtId,
        slot_id: slot!.id,
        start_at: slot!.start_at,
        end_at: slot!.end_at,
        status: 'PENDING_PAYMENT',
        price_total: 4000,
        currency: 'EUR',
      })
      .select()
      .single();
    expect(booking).toBeTruthy();

    await releaseExpiredHolds();

    // Check slot is released
    const { data: updatedSlot } = await testSupabase
      .from('court_slots')
      .select('status')
      .eq('id', slot!.id)
      .single();

    expect(updatedSlot?.status).toBe('AVAILABLE');

    // Check booking is expired
    const { data: updatedBooking } = await testSupabase
      .from('bookings')
      .select('status')
      .eq('id', booking!.id)
      .single();

    expect(updatedBooking?.status).toBe('EXPIRED');
  });

  it('should not release non-expired HELD slots', async () => {
    // Create non-expired HELD slot
    const activeSlot = createTestSlot(courtId, getFutureDate(25), 'HELD');
    activeSlot.hold_expires_at = getFutureDate(0.1).toISOString(); // Expires in 6 minutes

    const { data: slot } = await testSupabase
      .from('court_slots')
      .insert(activeSlot)
      .select()
      .single();
    expect(slot).toBeTruthy();

    await releaseExpiredHolds();

    // Check slot is still HELD
    const { data: updatedSlot } = await testSupabase
      .from('court_slots')
      .select('status')
      .eq('id', slot!.id)
      .single();

    expect(updatedSlot?.status).toBe('HELD');
  });
});
