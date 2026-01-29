import {
  findNearbyClubs,
  getClubDetails,
  getClubCourts,
  getCourtSlots,
} from '../../discovery/discovery.service';
import { testSupabase, setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';
import { testUsers, testClubs, testCourts, createTestSlot, getFutureDate } from '../helpers/fixtures';
import { NotFoundError } from '../../utils/errors';

describe('Discovery Service', () => {
  let clubId: string;
  let courtId: string;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await resetDatabase();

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
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('findNearbyClubs', () => {
    it('should find clubs within radius', async () => {
      // NYC coordinates (from test club)
      const lat = 40.7128;
      const lng = -74.0060;
      const radiusKm = 20;

      const clubs = await findNearbyClubs(lat, lng, radiusKm);

      // Should find at least our test club
      expect(clubs.length).toBeGreaterThan(0);
      expect(clubs.some(c => c.id === clubId)).toBe(true);
    });

    it('should return empty array when no clubs in radius', async () => {
      // Coordinates far from test club
      const lat = 0;
      const lng = 0;
      const radiusKm = 1;

      const clubs = await findNearbyClubs(lat, lng, radiusKm);

      expect(clubs).toEqual([]);
    });

    it('should use default radius when not provided', async () => {
      const lat = 40.7128;
      const lng = -74.0060;

      const clubs = await findNearbyClubs(lat, lng);

      expect(Array.isArray(clubs)).toBe(true);
    });
  });

  describe('getClubDetails', () => {
    it('should return club details', async () => {
      const club = await getClubDetails(clubId);

      expect(club.id).toBe(clubId);
      expect(club.name).toBe(testClubs.club1.name);
      expect(club.is_active).toBe(true);
    });

    it('should throw error when club does not exist', async () => {
      await expect(
        getClubDetails('00000000-0000-0000-0000-000000000000')
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw error when club is inactive', async () => {
      // Create inactive club
      const { data: inactiveClub } = await testSupabase
        .from('clubs')
        .insert({
          ...testClubs.club1,
          id: undefined,
          name: 'Inactive Club',
          is_active: false,
        })
        .select()
        .single();

      await expect(
        getClubDetails(inactiveClub.id)
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('getClubCourts', () => {
    it('should return all active courts for club', async () => {
      // Create another court
      await testSupabase.from('courts').insert({
        ...testCourts.court2,
        club_id: clubId,
      });

      const courts = await getClubCourts(clubId);

      expect(courts.length).toBeGreaterThanOrEqual(2);
      expect(courts.every(c => c.club_id === clubId)).toBe(true);
      expect(courts.every(c => c.is_active)).toBe(true);
    });

    it('should not return inactive courts', async () => {
      // Create inactive court
      await testSupabase.from('courts').insert({
        ...testCourts.court2,
        club_id: clubId,
        is_active: false,
      });

      const courts = await getClubCourts(clubId);

      expect(courts.every(c => c.is_active)).toBe(true);
    });

    it('should return empty array when club has no courts', async () => {
      // Create club without courts
      const { data: newClub } = await testSupabase
        .from('clubs')
        .insert({
          ...testClubs.club1,
          id: undefined,
          name: 'Empty Club',
        })
        .select()
        .single();

      const courts = await getClubCourts(newClub.id);

      expect(courts).toEqual([]);
    });
  });

  describe('getCourtSlots', () => {
    it('should return available slots in date range', async () => {
      const from = getFutureDate(24).toISOString();
      const to = getFutureDate(48).toISOString();

      // Create slots
      const slot1 = createTestSlot(courtId, getFutureDate(25), 'AVAILABLE');
      const slot2 = createTestSlot(courtId, getFutureDate(30), 'AVAILABLE');
      const slot3 = createTestSlot(courtId, getFutureDate(50), 'AVAILABLE'); // Outside range

      await testSupabase.from('court_slots').insert([slot1, slot2, slot3]);

      const slots = await getCourtSlots(courtId, from, to);

      expect(slots.length).toBe(2);
      expect(slots.every(s => s.status === 'AVAILABLE')).toBe(true);
    });

    it('should not return non-available slots', async () => {
      const from = getFutureDate(24).toISOString();
      const to = getFutureDate(48).toISOString();

      // Create slots with different statuses
      const slot1 = createTestSlot(courtId, getFutureDate(25), 'AVAILABLE');
      const slot2 = createTestSlot(courtId, getFutureDate(30), 'BOOKED');
      const slot3 = createTestSlot(courtId, getFutureDate(35), 'HELD');

      await testSupabase.from('court_slots').insert([slot1, slot2, slot3]);

      const slots = await getCourtSlots(courtId, from, to);

      expect(slots.length).toBe(1);
      expect(slots[0].status).toBe('AVAILABLE');
    });

    it('should return slots ordered by start_at ascending', async () => {
      const from = getFutureDate(24).toISOString();
      const to = getFutureDate(48).toISOString();

      // Create slots in reverse order
      const slot1 = createTestSlot(courtId, getFutureDate(35), 'AVAILABLE');
      const slot2 = createTestSlot(courtId, getFutureDate(25), 'AVAILABLE');
      const slot3 = createTestSlot(courtId, getFutureDate(30), 'AVAILABLE');

      await testSupabase.from('court_slots').insert([slot1, slot2, slot3]);

      const slots = await getCourtSlots(courtId, from, to);

      expect(slots.length).toBe(3);
      for (let i = 1; i < slots.length; i++) {
        expect(new Date(slots[i].start_at).getTime()).toBeGreaterThanOrEqual(
          new Date(slots[i - 1].start_at).getTime()
        );
      }
    });
  });
});
