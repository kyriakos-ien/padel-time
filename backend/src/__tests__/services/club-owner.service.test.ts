import {
  createClub,
  getOwnerClubs,
  getClubById,
  updateClub,
  createCourt,
  getClubCourts,
  updateCourt,
  deleteCourt,
  setClubOpenHours,
  getClubOpenHours,
  createPricingRule,
  getClubPricingRules,
  deletePricingRule,
  getClubBookings,
  getClubRevenue,
  getClubPayouts,
} from '../../club-owner/club-owner.service';
import { testSupabase, setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';
import { testUsers, testClubs, testCourts, testPricingRules, createTestBooking, getFutureDate } from '../helpers/fixtures';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../utils/errors';

describe('Club Owner Service', () => {
  let ownerId: string;
  let clubId: string;
  let courtId: string;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await resetDatabase();

    const { data: owner } = await testSupabase
      .from('users')
      .insert(testUsers.clubOwner)
      .select()
      .single();
    ownerId = owner.id;
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('createClub', () => {
    it('should create new club', async () => {
      const club = await createClub({
        ownerId,
        name: 'New Club',
        address: '123 Street',
        city: 'City',
        country: 'USA',
        timezone: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.0060,
      });

      expect(club.name).toBe('New Club');
      expect(club.owner_user_id).toBe(ownerId);
      expect(club.is_active).toBe(true);
    });
  });

  describe('getOwnerClubs', () => {
    beforeEach(async () => {
      const club = await createClub({
        ownerId,
        name: 'Test Club',
        address: '123 Street',
        city: 'City',
        country: 'USA',
        timezone: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.0060,
      });
      clubId = club.id;
    });

    it('should return all clubs for owner', async () => {
      const clubs = await getOwnerClubs(ownerId);

      expect(clubs.length).toBeGreaterThan(0);
      expect(clubs.every(c => c.owner_user_id === ownerId)).toBe(true);
    });
  });

  describe('getClubById', () => {
    beforeEach(async () => {
      const club = await createClub({
        ownerId,
        name: 'Test Club',
        address: '123 Street',
        city: 'City',
        country: 'USA',
        timezone: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.0060,
      });
      clubId = club.id;
    });

    it('should return club when owner matches', async () => {
      const club = await getClubById(clubId, ownerId);

      expect(club.id).toBe(clubId);
    });

    it('should throw error when club does not exist', async () => {
      await expect(
        getClubById('00000000-0000-0000-0000-000000000000', ownerId)
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw error when owner does not match', async () => {
      const { data: otherOwner } = await testSupabase
        .from('users')
        .insert({
          ...testUsers.user1,
          role: 'CLUB_OWNER',
        })
        .select()
        .single();

      await expect(
        getClubById(clubId, otherOwner.id)
      ).rejects.toThrow(ForbiddenError);
    });
  });

  describe('updateClub', () => {
    beforeEach(async () => {
      const club = await createClub({
        ownerId,
        name: 'Test Club',
        address: '123 Street',
        city: 'City',
        country: 'USA',
        timezone: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.0060,
      });
      clubId = club.id;
    });

    it('should update club fields', async () => {
      const updated = await updateClub(clubId, ownerId, {
        name: 'Updated Club',
        is_active: false,
      });

      expect(updated.name).toBe('Updated Club');
      expect(updated.is_active).toBe(false);
    });
  });

  describe('createCourt', () => {
    beforeEach(async () => {
      const club = await createClub({
        ownerId,
        name: 'Test Club',
        address: '123 Street',
        city: 'City',
        country: 'USA',
        timezone: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.0060,
      });
      clubId = club.id;
    });

    it('should create new court', async () => {
      const court = await createCourt({
        clubId,
        ownerId,
        name: 'Court 1',
        type: 'INDOOR',
      });

      expect(court.name).toBe('Court 1');
      expect(court.club_id).toBe(clubId);
      expect(court.is_active).toBe(true);
      courtId = court.id;
    });
  });

  describe('getClubCourts', () => {
    beforeEach(async () => {
      const club = await createClub({
        ownerId,
        name: 'Test Club',
        address: '123 Street',
        city: 'City',
        country: 'USA',
        timezone: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.0060,
      });
      clubId = club.id;

      const court = await createCourt({
        clubId,
        ownerId,
        name: 'Court 1',
        type: 'INDOOR',
      });
      courtId = court.id;
    });

    it('should return all courts for club', async () => {
      const courts = await getClubCourts(clubId, ownerId);

      expect(courts.length).toBeGreaterThan(0);
      expect(courts.every(c => c.club_id === clubId)).toBe(true);
    });
  });

  describe('updateCourt', () => {
    beforeEach(async () => {
      const club = await createClub({
        ownerId,
        name: 'Test Club',
        address: '123 Street',
        city: 'City',
        country: 'USA',
        timezone: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.0060,
      });
      clubId = club.id;

      const court = await createCourt({
        clubId,
        ownerId,
        name: 'Court 1',
        type: 'INDOOR',
      });
      courtId = court.id;
    });

    it('should update court fields', async () => {
      const updated = await updateCourt(courtId, ownerId, {
        name: 'Updated Court',
        type: 'OUTDOOR',
      });

      expect(updated.name).toBe('Updated Court');
      expect(updated.type).toBe('OUTDOOR');
    });
  });

  describe('deleteCourt', () => {
    beforeEach(async () => {
      const club = await createClub({
        ownerId,
        name: 'Test Club',
        address: '123 Street',
        city: 'City',
        country: 'USA',
        timezone: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.0060,
      });
      clubId = club.id;

      const court = await createCourt({
        clubId,
        ownerId,
        name: 'Court 1',
        type: 'INDOOR',
      });
      courtId = court.id;
    });

    it('should soft delete court by deactivating', async () => {
      await deleteCourt(courtId, ownerId);

      const { data: court } = await testSupabase
        .from('courts')
        .select('is_active')
        .eq('id', courtId)
        .single();

      expect(court?.is_active).toBe(false);
    });

    it('should throw error when court has future bookings', async () => {
      // Create future booking
      const { data: user } = await testSupabase
        .from('users')
        .insert(testUsers.user1)
        .select()
        .single();

      const { data: slot } = await testSupabase
        .from('court_slots')
        .insert({
          court_id: courtId,
          start_at: getFutureDate(25).toISOString(),
          end_at: getFutureDate(26.5).toISOString(),
          status: 'BOOKED',
        })
        .select()
        .single();

      await testSupabase.from('bookings').insert({
        user_id: user.id,
        club_id: clubId,
        court_id: courtId,
        slot_id: slot.id,
        start_at: slot.start_at,
        end_at: slot.end_at,
        type: 'PRIVATE',
        status: 'CONFIRMED',
        price_total: 4000,
        currency: 'EUR',
      });

      await expect(
        deleteCourt(courtId, ownerId)
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('setClubOpenHours', () => {
    beforeEach(async () => {
      const club = await createClub({
        ownerId,
        name: 'Test Club',
        address: '123 Street',
        city: 'City',
        country: 'USA',
        timezone: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.0060,
      });
      clubId = club.id;
    });

    it('should set open hours for club', async () => {
      const hours = await setClubOpenHours(clubId, ownerId, {
        hours: [
          { weekday: 1, open_time: '09:00:00', close_time: '22:00:00' },
          { weekday: 2, open_time: '09:00:00', close_time: '22:00:00' },
        ],
      });

      expect(hours.length).toBe(2);
    });
  });

  describe('getClubOpenHours', () => {
    beforeEach(async () => {
      const club = await createClub({
        ownerId,
        name: 'Test Club',
        address: '123 Street',
        city: 'City',
        country: 'USA',
        timezone: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.0060,
      });
      clubId = club.id;

      await setClubOpenHours(clubId, ownerId, {
        hours: [
          { weekday: 1, open_time: '09:00:00', close_time: '22:00:00' },
        ],
      });
    });

    it('should return open hours for club', async () => {
      const hours = await getClubOpenHours(clubId, ownerId);

      expect(hours.length).toBeGreaterThan(0);
    });
  });

  describe('createPricingRule', () => {
    beforeEach(async () => {
      const club = await createClub({
        ownerId,
        name: 'Test Club',
        address: '123 Street',
        city: 'City',
        country: 'USA',
        timezone: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.0060,
      });
      clubId = club.id;

      const court = await createCourt({
        clubId,
        ownerId,
        name: 'Court 1',
        type: 'INDOOR',
      });
      courtId = court.id;
    });

    it('should create pricing rule', async () => {
      const rule = await createPricingRule({
        clubId,
        ownerId,
        start_time: '09:00:00',
        end_time: '17:00:00',
        price_total: 3000,
        currency: 'EUR',
      });

      expect(rule.club_id).toBe(clubId);
      expect(rule.price_total).toBe(3000);
    });

    it('should create court-specific pricing rule', async () => {
      const rule = await createPricingRule({
        clubId,
        ownerId,
        courtId,
        start_time: '09:00:00',
        end_time: '17:00:00',
        price_total: 3500,
        currency: 'EUR',
      });

      expect(rule.court_id).toBe(courtId);
    });
  });

  describe('getClubPricingRules', () => {
    beforeEach(async () => {
      const club = await createClub({
        ownerId,
        name: 'Test Club',
        address: '123 Street',
        city: 'City',
        country: 'USA',
        timezone: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.0060,
      });
      clubId = club.id;

      await createPricingRule({
        clubId,
        ownerId,
        start_time: '09:00:00',
        end_time: '17:00:00',
        price_total: 3000,
        currency: 'EUR',
      });
    });

    it('should return all pricing rules for club', async () => {
      const rules = await getClubPricingRules(clubId, ownerId);

      expect(rules.length).toBeGreaterThan(0);
      expect(rules.every(r => r.club_id === clubId)).toBe(true);
    });
  });

  describe('deletePricingRule', () => {
    let ruleId: string;

    beforeEach(async () => {
      const club = await createClub({
        ownerId,
        name: 'Test Club',
        address: '123 Street',
        city: 'City',
        country: 'USA',
        timezone: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.0060,
      });
      clubId = club.id;

      const rule = await createPricingRule({
        clubId,
        ownerId,
        start_time: '09:00:00',
        end_time: '17:00:00',
        price_total: 3000,
        currency: 'EUR',
      });
      ruleId = rule.id;
    });

    it('should delete pricing rule', async () => {
      await deletePricingRule(ruleId, ownerId);

      const { data: rule } = await testSupabase
        .from('pricing_rules')
        .select('*')
        .eq('id', ruleId)
        .single();

      expect(rule).toBeNull();
    });
  });

  describe('getClubBookings', () => {
    beforeEach(async () => {
      const club = await createClub({
        ownerId,
        name: 'Test Club',
        address: '123 Street',
        city: 'City',
        country: 'USA',
        timezone: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.0060,
      });
      clubId = club.id;

      const court = await createCourt({
        clubId,
        ownerId,
        name: 'Court 1',
        type: 'INDOOR',
      });
      courtId = court.id;
    });

    it('should return bookings for club', async () => {
      const { data: user } = await testSupabase
        .from('users')
        .insert(testUsers.user1)
        .select()
        .single();

      const { data: slot } = await testSupabase
        .from('court_slots')
        .insert({
          court_id: courtId,
          start_at: getFutureDate(25).toISOString(),
          end_at: getFutureDate(26.5).toISOString(),
          status: 'BOOKED',
        })
        .select()
        .single();

      await testSupabase.from('bookings').insert({
        user_id: user.id,
        club_id: clubId,
        court_id: courtId,
        slot_id: slot.id,
        start_at: slot.start_at,
        end_at: slot.end_at,
        type: 'PRIVATE',
        status: 'CONFIRMED',
        price_total: 4000,
        currency: 'EUR',
      });

      const bookings = await getClubBookings(clubId, ownerId);

      expect(bookings.length).toBeGreaterThan(0);
    });
  });

  describe('getClubRevenue', () => {
    beforeEach(async () => {
      const club = await createClub({
        ownerId,
        name: 'Test Club',
        address: '123 Street',
        city: 'City',
        country: 'USA',
        timezone: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.0060,
      });
      clubId = club.id;
    });

    it('should calculate revenue statistics', async () => {
      const stats = await getClubRevenue(clubId, ownerId);

      expect(stats).toBeDefined();
      expect(stats.total_bookings).toBeGreaterThanOrEqual(0);
      expect(stats.total_revenue).toBeGreaterThanOrEqual(0);
      expect(stats.confirmed_bookings).toBeGreaterThanOrEqual(0);
    });
  });

  describe('getClubPayouts', () => {
    beforeEach(async () => {
      const club = await createClub({
        ownerId,
        name: 'Test Club',
        address: '123 Street',
        city: 'City',
        country: 'USA',
        timezone: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.0060,
      });
      clubId = club.id;
    });

    it('should return payout history', async () => {
      const payouts = await getClubPayouts(clubId, ownerId);

      expect(Array.isArray(payouts)).toBe(true);
    });
  });
});
