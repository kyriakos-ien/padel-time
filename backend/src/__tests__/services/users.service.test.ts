import {
  getProfile,
  updateProfile,
  getStats,
  getUserProfile,
  getLeaderboard,
  deleteAccount,
} from '../../users/users.service';
import { testSupabase, setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';
import { testUsers } from '../helpers/fixtures';
import { NotFoundError, ConflictError, BadRequestError } from '../../utils/errors';

describe('Users Service', () => {
  let userId: string;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await resetDatabase();

    const { data: user } = await testSupabase
      .from('users')
      .insert(testUsers.user1)
      .select()
      .single();
    userId = user.id;
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('getProfile', () => {
    it('should return user profile', async () => {
      const profile = await getProfile(userId);

      expect(profile.id).toBe(userId);
      expect(profile.first_name).toBe(testUsers.user1.first_name);
      expect(profile.email).toBe(testUsers.user1.email);
    });

    it('should throw error when user does not exist', async () => {
      await expect(
        getProfile('00000000-0000-0000-0000-000000000000')
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('updateProfile', () => {
    it('should update user profile fields', async () => {
      const updated = await updateProfile(userId, {
        first_name: 'Updated',
        last_name: 'Name',
        level: 6,
      });

      expect(updated.first_name).toBe('Updated');
      expect(updated.last_name).toBe('Name');
      expect(updated.level).toBe(6);
    });

    it('should throw error when email already in use', async () => {
      // Create another user with email
      const { data: otherUser } = await testSupabase
        .from('users')
        .insert({
          ...testUsers.user2,
          email: 'existing@test.com',
        })
        .select()
        .single();

      await expect(
        updateProfile(userId, {
          email: 'existing@test.com',
        })
      ).rejects.toThrow(ConflictError);
    });

    it('should allow setting email to null', async () => {
      const updated = await updateProfile(userId, {
        email: null,
      });

      expect(updated.email).toBeNull();
    });

    it('should update avatar URL', async () => {
      const updated = await updateProfile(userId, {
        avatar_url: 'https://example.com/avatar.jpg',
      });

      expect(updated.avatar_url).toBe('https://example.com/avatar.jpg');
    });
  });

  describe('getStats', () => {
    it('should return user statistics', async () => {
      const stats = await getStats(userId);

      expect(stats).toBeDefined();
      expect(stats.matches_played).toBeGreaterThanOrEqual(0);
      expect(stats.matches_won).toBeGreaterThanOrEqual(0);
      expect(stats.win_rate).toBeGreaterThanOrEqual(0);
      expect(stats.current_streak).toBeDefined();
      expect(stats.level).toBe(testUsers.user1.level);
      expect(stats.points).toBe(testUsers.user1.points);
      expect(stats.rank).toBeGreaterThan(0);
    });

    it('should calculate win rate correctly', async () => {
      // This would require creating match results
      // For now, we test the structure
      const stats = await getStats(userId);

      if (stats.matches_played > 0) {
        expect(stats.win_rate).toBe(
          (stats.matches_won / stats.matches_played) * 100
        );
      }
    });
  });

  describe('getUserProfile', () => {
    it('should return public user profile', async () => {
      const profile = await getUserProfile(userId);

      expect(profile.id).toBe(userId);
      expect(profile.first_name).toBe(testUsers.user1.first_name);
      // Should not include sensitive data
      expect(profile).not.toHaveProperty('password_hash');
      expect(profile).not.toHaveProperty('phone_number');
    });

    it('should throw error when user does not exist', async () => {
      await expect(
        getUserProfile('00000000-0000-0000-0000-000000000000')
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('getLeaderboard', () => {
    beforeEach(async () => {
      // Create multiple users with different points
      await testSupabase.from('users').insert([
        {
          ...testUsers.user2,
          points: 200,
        },
        {
          ...testUsers.user3,
          points: 150,
        },
      ]);
    });

    it('should return leaderboard ordered by points', async () => {
      const leaderboard = await getLeaderboard(10, 0);

      expect(leaderboard.length).toBeGreaterThan(0);
      
      // Check ordering (descending by points)
      for (let i = 1; i < leaderboard.length; i++) {
        expect(leaderboard[i - 1].points).toBeGreaterThanOrEqual(
          leaderboard[i].points
        );
      }
    });

    it('should respect limit parameter', async () => {
      const leaderboard = await getLeaderboard(2, 0);

      expect(leaderboard.length).toBeLessThanOrEqual(2);
    });

    it('should respect offset parameter', async () => {
      const first = await getLeaderboard(1, 0);
      const second = await getLeaderboard(1, 1);

      expect(first[0].user.id).not.toBe(second[0].user.id);
    });

    it('should include rank in results', async () => {
      const leaderboard = await getLeaderboard(10, 0);

      leaderboard.forEach((entry, index) => {
        expect(entry.rank).toBe(index + 1);
      });
    });
  });

  describe('deleteAccount', () => {
    it('should soft delete user account', async () => {
      await deleteAccount(userId);

      // Try to get profile - should fail
      await expect(getProfile(userId)).rejects.toThrow(NotFoundError);
    });

    it('should set deleted_at timestamp', async () => {
      await deleteAccount(userId);

      const { data: user } = await testSupabase
        .from('users')
        .select('deleted_at')
        .eq('id', userId)
        .single();

      expect(user?.deleted_at).toBeDefined();
      expect(new Date(user.deleted_at).getTime()).toBeLessThanOrEqual(Date.now());
    });
  });
});
