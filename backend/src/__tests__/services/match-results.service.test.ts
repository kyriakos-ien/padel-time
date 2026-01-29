import {
  submitMatchResult,
  confirmMatchResult,
  getMatchResultForEvent,
  getMatchResult,
} from '../../match-results/match-results.service';
import { testSupabase, setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';
import {
  testUsers,
  testClubs,
  testCourts,
  createTestSlot,
  createTestEvent,
  getFutureDate,
  getPastDate,
} from '../helpers/fixtures';
import { NotFoundError, ConflictError, BadRequestError, ForbiddenError } from '../../utils/errors';

// Mock points service
jest.mock('../../match-results/points.service', () => ({
  calculatePoints: jest.fn().mockReturnValue(10),
  calculateAverageLevel: jest.fn().mockReturnValue(5),
}));

// Mock audit
jest.mock('../../utils/audit', () => ({
  createAuditLog: jest.fn().mockResolvedValue(undefined),
}));

describe('Match Results Service', () => {
  let creatorId: string;
  let user2Id: string;
  let user3Id: string;
  let user4Id: string;
  let clubId: string;
  let courtId: string;
  let eventId: string;
  let slotId: string;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await resetDatabase();

    // Create users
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
        email: 'user4@test.com',
        phone_number: '+1234567894',
        gender: 'FEMALE',
        level: 5,
      })
      .select()
      .single();
    user4Id = user4.id;

    // Create club and court
    const { data: club } = await testSupabase
      .from('clubs')
      .insert(testClubs.club1)
      .select()
      .single();
    clubId = club.id;

    const { data: court } = await testSupabase
      .from('courts')
      .insert({
        ...testCourts.court1,
        club_id: clubId,
      })
      .select()
      .single();
    courtId = court.id;

    // Create confirmed event with 4 participants
    const startAt = getPastDate(2); // Match ended 2 hours ago
    const slot = createTestSlot(courtId, startAt, 'BOOKED');
    slot.end_at = getPastDate(0.5).toISOString(); // Ended 30 min ago

    const { data: createdSlot } = await testSupabase
      .from('court_slots')
      .insert(slot)
      .select()
      .single();
    slotId = createdSlot.id;

    const { data: booking } = await testSupabase
      .from('bookings')
      .insert({
        type: 'PUBLIC_EVENT',
        user_id: creatorId,
        club_id: clubId,
        court_id: courtId,
        slot_id: slotId,
        start_at: slot.start_at,
        end_at: slot.end_at,
        status: 'CONFIRMED',
        price_total: 4000,
        currency: 'EUR',
      })
      .select()
      .single();

    const { data: event } = await testSupabase
      .from('events')
      .insert({
        booking_id: booking.id,
        club_id: clubId,
        court_id: courtId,
        slot_id: slotId,
        creator_user_id: creatorId,
        gender_rule: 'MIXED',
        match_type: 'COMPETITIVE',
        required_level: 5,
        join_deadline_at: getPastDate(25).toISOString(),
        slots_total: 4,
        slots_filled: 4,
        male_count: 2,
        female_count: 2,
        status: 'CONFIRMED',
      })
      .select()
      .single();
    eventId = event.id;

    // Create participants
    await testSupabase.from('event_participants').insert([
      { event_id: eventId, user_id: creatorId, team: 'TEAM1', status: 'ACTIVE' },
      { event_id: eventId, user_id: user2Id, team: 'TEAM1', status: 'ACTIVE' },
      { event_id: eventId, user_id: user3Id, team: 'TEAM2', status: 'ACTIVE' },
      { event_id: eventId, user_id: user4Id, team: 'TEAM2', status: 'ACTIVE' },
    ]);
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('submitMatchResult', () => {
    it('should submit match result when creator submits valid score', async () => {
      const result = await submitMatchResult(creatorId, eventId, {
        team1: [creatorId, user2Id],
        team2: [user3Id, user4Id],
        sets: [
          { team1_score: 6, team2_score: 4 },
          { team1_score: 6, team2_score: 3 },
        ],
      });

      expect(result).toBeDefined();
      expect(result.event_id).toBe(eventId);
      expect(result.status).toBe('SUBMITTED');
      expect(result.submitted_by_user_id).toBe(creatorId);
    });

    it('should throw error when event is not confirmed', async () => {
      // Create OPEN event
      const startAt = getPastDate(2);
      const slot = createTestSlot(courtId, startAt, 'BOOKED');
      slot.end_at = getPastDate(0.5).toISOString();

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const { data: booking } = await testSupabase
        .from('bookings')
        .insert({
          type: 'PUBLIC_EVENT',
          user_id: creatorId,
          club_id: clubId,
          court_id: courtId,
          slot_id: createdSlot.id,
          start_at: slot.start_at,
          end_at: slot.end_at,
          status: 'CONFIRMED',
          price_total: 4000,
          currency: 'EUR',
        })
        .select()
        .single();

      const { data: openEvent } = await testSupabase
        .from('events')
        .insert({
          booking_id: booking.id,
          club_id: clubId,
          court_id: courtId,
          slot_id: createdSlot.id,
          creator_user_id: creatorId,
          gender_rule: 'MIXED',
          match_type: 'COMPETITIVE',
          required_level: 5,
          join_deadline_at: getPastDate(25).toISOString(),
          slots_total: 4,
          slots_filled: 4,
          status: 'OPEN', // Not confirmed
        })
        .select()
        .single();

      await expect(
        submitMatchResult(creatorId, openEvent.id, {
          team1: [creatorId, user2Id],
          team2: [user3Id, user4Id],
          sets: [
            { team1_score: 6, team2_score: 4 },
            { team1_score: 6, team2_score: 3 },
          ],
        })
      ).rejects.toThrow(BadRequestError);
    });

    it('should throw error when user is not creator', async () => {
      await expect(
        submitMatchResult(user2Id, eventId, {
          team1: [creatorId, user2Id],
          team2: [user3Id, user4Id],
          sets: [
            { team1_score: 6, team2_score: 4 },
            { team1_score: 6, team2_score: 3 },
          ],
        })
      ).rejects.toThrow(ForbiddenError);
    });

    it('should throw error when match has not ended', async () => {
      // Create event with future slot
      const startAt = getFutureDate(1);
      const slot = createTestSlot(courtId, startAt, 'BOOKED');

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const { data: booking } = await testSupabase
        .from('bookings')
        .insert({
          type: 'PUBLIC_EVENT',
          user_id: creatorId,
          club_id: clubId,
          court_id: courtId,
          slot_id: createdSlot.id,
          start_at: slot.start_at,
          end_at: slot.end_at,
          status: 'CONFIRMED',
          price_total: 4000,
          currency: 'EUR',
        })
        .select()
        .single();

      const { data: futureEvent } = await testSupabase
        .from('events')
        .insert({
          booking_id: booking.id,
          club_id: clubId,
          court_id: courtId,
          slot_id: createdSlot.id,
          creator_user_id: creatorId,
          gender_rule: 'MIXED',
          match_type: 'COMPETITIVE',
          required_level: 5,
          join_deadline_at: getPastDate(25).toISOString(),
          slots_total: 4,
          slots_filled: 4,
          status: 'CONFIRMED',
        })
        .select()
        .single();

      await expect(
        submitMatchResult(creatorId, futureEvent.id, {
          team1: [creatorId, user2Id],
          team2: [user3Id, user4Id],
          sets: [
            { team1_score: 6, team2_score: 4 },
            { team1_score: 6, team2_score: 3 },
          ],
        })
      ).rejects.toThrow(BadRequestError);
    });

    it('should throw error when submission deadline passed', async () => {
      // Create event that ended more than 24h ago
      const startAt = getPastDate(30);
      const slot = createTestSlot(courtId, startAt, 'BOOKED');
      slot.end_at = getPastDate(25).toISOString(); // Ended 25h ago

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const { data: booking } = await testSupabase
        .from('bookings')
        .insert({
          type: 'PUBLIC_EVENT',
          user_id: creatorId,
          club_id: clubId,
          court_id: courtId,
          slot_id: createdSlot.id,
          start_at: slot.start_at,
          end_at: slot.end_at,
          status: 'CONFIRMED',
          price_total: 4000,
          currency: 'EUR',
        })
        .select()
        .single();

      const { data: oldEvent } = await testSupabase
        .from('events')
        .insert({
          booking_id: booking.id,
          club_id: clubId,
          court_id: courtId,
          slot_id: createdSlot.id,
          creator_user_id: creatorId,
          gender_rule: 'MIXED',
          match_type: 'COMPETITIVE',
          required_level: 5,
          join_deadline_at: getPastDate(50).toISOString(),
          slots_total: 4,
          slots_filled: 4,
          status: 'CONFIRMED',
        })
        .select()
        .single();

      await expect(
        submitMatchResult(creatorId, oldEvent.id, {
          team1: [creatorId, user2Id],
          team2: [user3Id, user4Id],
          sets: [
            { team1_score: 6, team2_score: 4 },
            { team1_score: 6, team2_score: 3 },
          ],
        })
      ).rejects.toThrow(BadRequestError);
    });

    it('should throw error when score is invalid (tied set)', async () => {
      await expect(
        submitMatchResult(creatorId, eventId, {
          team1: [creatorId, user2Id],
          team2: [user3Id, user4Id],
          sets: [
            { team1_score: 6, team2_score: 6 }, // Tied - invalid
            { team1_score: 6, team2_score: 3 },
          ],
        })
      ).rejects.toThrow(BadRequestError);
    });

    it('should throw error when score is invalid (no winner)', async () => {
      await expect(
        submitMatchResult(creatorId, eventId, {
          team1: [creatorId, user2Id],
          team2: [user3Id, user4Id],
          sets: [
            { team1_score: 6, team2_score: 4 },
            { team2_score: 6, team1_score: 4 }, // Each team won one
            // Need third set for winner
          ],
        })
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('confirmMatchResult', () => {
    let matchResultId: string;

    beforeEach(async () => {
      const result = await submitMatchResult(creatorId, eventId, {
        team1: [creatorId, user2Id],
        team2: [user3Id, user4Id],
        sets: [
          { team1_score: 6, team2_score: 4 },
          { team1_score: 6, team2_score: 3 },
        ],
      });
      matchResultId = result.id;
    });

    it('should confirm match result when opposing team member confirms', async () => {
      // user3 is in team2 (opposing team)
      const result = await confirmMatchResult(user3Id, matchResultId);

      expect(result.status).toBe('CONFIRMED');
      expect(result.confirmed_by_user_ids).toContain(user3Id);
    });

    it('should throw error when user is from same team as submitter', async () => {
      // user2 is in same team as creator (team1)
      await expect(
        confirmMatchResult(user2Id, matchResultId)
      ).rejects.toThrow(ForbiddenError);
    });

    it('should throw error when match result is already confirmed', async () => {
      await confirmMatchResult(user3Id, matchResultId);

      // Try to confirm again
      await expect(
        confirmMatchResult(user4Id, matchResultId)
      ).rejects.toThrow(ConflictError);
    });

    it('should throw error when user is not participant', async () => {
      const { data: nonParticipant } = await testSupabase
        .from('users')
        .insert({
          ...testUsers.user1,
          id: undefined,
          email: 'non@test.com',
          phone_number: '+1999999999',
        })
        .select()
        .single();

      await expect(
        confirmMatchResult(nonParticipant.id, matchResultId)
      ).rejects.toThrow(ForbiddenError);
    });
  });

  describe('getMatchResultForEvent', () => {
    it('should return match result when exists', async () => {
      const result = await submitMatchResult(creatorId, eventId, {
        team1: [creatorId, user2Id],
        team2: [user3Id, user4Id],
        sets: [
          { team1_score: 6, team2_score: 4 },
          { team1_score: 6, team2_score: 3 },
        ],
      });

      const retrieved = await getMatchResultForEvent(eventId);

      expect(retrieved).toBeDefined();
      expect(retrieved?.id).toBe(result.id);
    });

    it('should return null when no match result exists', async () => {
      // Create event without result
      const startAt = getPastDate(2);
      const slot = createTestSlot(courtId, startAt, 'BOOKED');
      slot.end_at = getPastDate(0.5).toISOString();

      const { data: createdSlot } = await testSupabase
        .from('court_slots')
        .insert(slot)
        .select()
        .single();

      const { data: booking } = await testSupabase
        .from('bookings')
        .insert({
          type: 'PUBLIC_EVENT',
          user_id: creatorId,
          club_id: clubId,
          court_id: courtId,
          slot_id: createdSlot.id,
          start_at: slot.start_at,
          end_at: slot.end_at,
          status: 'CONFIRMED',
          price_total: 4000,
          currency: 'EUR',
        })
        .select()
        .single();

      const { data: newEvent } = await testSupabase
        .from('events')
        .insert({
          booking_id: booking.id,
          club_id: clubId,
          court_id: courtId,
          slot_id: createdSlot.id,
          creator_user_id: creatorId,
          gender_rule: 'MIXED',
          match_type: 'COMPETITIVE',
          required_level: 5,
          join_deadline_at: getPastDate(25).toISOString(),
          slots_total: 4,
          slots_filled: 4,
          status: 'CONFIRMED',
        })
        .select()
        .single();

      const result = await getMatchResultForEvent(newEvent.id);

      expect(result).toBeNull();
    });
  });

  describe('getMatchResult', () => {
    it('should return match result when user is participant', async () => {
      const result = await submitMatchResult(creatorId, eventId, {
        team1: [creatorId, user2Id],
        team2: [user3Id, user4Id],
        sets: [
          { team1_score: 6, team2_score: 4 },
          { team1_score: 6, team2_score: 3 },
        ],
      });

      const retrieved = await getMatchResult(result.id, user2Id);

      expect(retrieved.id).toBe(result.id);
    });

    it('should throw error when user is not participant', async () => {
      const result = await submitMatchResult(creatorId, eventId, {
        team1: [creatorId, user2Id],
        team2: [user3Id, user4Id],
        sets: [
          { team1_score: 6, team2_score: 4 },
          { team1_score: 6, team2_score: 3 },
        ],
      });

      const { data: nonParticipant } = await testSupabase
        .from('users')
        .insert({
          ...testUsers.user1,
          id: undefined,
          email: 'non@test.com',
          phone_number: '+1999999998',
        })
        .select()
        .single();

      await expect(
        getMatchResult(result.id, nonParticipant.id)
      ).rejects.toThrow(ForbiddenError);
    });
  });
});
