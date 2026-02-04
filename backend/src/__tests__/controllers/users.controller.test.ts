import request from 'supertest';
import express, { Express } from 'express';
import userRoutes from '../../users/users.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { testUsers } from '../helpers/fixtures';

// Mock services
jest.mock('../../users/users.service', () => ({
  getProfile: jest.fn(),
  updateProfile: jest.fn(),
  getStats: jest.fn(),
  getUserProfile: jest.fn(),
  getLeaderboard: jest.fn(),
  deleteAccount: jest.fn(),
}));

// Mock auth middleware
jest.mock('../../middleware/auth.middleware', () => ({
  authenticate: jest.fn((req, _res, next) => {
    req.user = testUsers.user1;
    req.userId = testUsers.user1.id;
    next();
  }),
}));

describe('Users Controller', () => {
  let app: Express;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/users', authenticate, userRoutes);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /users/profile', () => {
    it('should return user profile', async () => {
      const { getProfile } = require('../../users/users.service');
      getProfile.mockResolvedValue(testUsers.user1);

      const response = await request(app)
        .get('/users/profile')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.user).toBeDefined();
    });
  });

  describe('PUT /users/profile', () => {
    it('should update user profile', async () => {
      const { updateProfile } = require('../../users/users.service');
      updateProfile.mockResolvedValue({
        ...testUsers.user1,
        first_name: 'Updated',
      });

      const response = await request(app)
        .put('/users/profile')
        .send({ first_name: 'Updated' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.user.first_name).toBe('Updated');
    });
  });

  describe('GET /users/stats', () => {
    it('should return user statistics', async () => {
      const { getStats } = require('../../users/users.service');
      getStats.mockResolvedValue({
        matches_played: 10,
        matches_won: 7,
        win_rate: 70,
        current_streak: 3,
        level: 5,
        points: 100,
        rank: 1,
      });

      const response = await request(app)
        .get('/users/stats')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.stats).toBeDefined();
    });
  });

  describe('GET /users/leaderboard', () => {
    it('should return leaderboard', async () => {
      const { getLeaderboard } = require('../../users/users.service');
      getLeaderboard.mockResolvedValue([
        { rank: 1, user: testUsers.user1, points: 100 },
      ]);

      const response = await request(app)
        .get('/users/leaderboard')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.leaderboard).toBeDefined();
    });
  });
});
