import request from 'supertest';
import express, { Express } from 'express';
import matchResultRoutes from '../../match-results/match-results.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { testUsers } from '../helpers/fixtures';

// Mock services
jest.mock('../../match-results/match-results.service', () => ({
  submitMatchResult: jest.fn(),
  confirmMatchResult: jest.fn(),
  getMatchResultForEvent: jest.fn(),
  getMatchResult: jest.fn(),
}));

// Mock auth middleware
jest.mock('../../middleware/auth.middleware', () => ({
  authenticate: jest.fn((req, _res, next) => {
    req.user = testUsers.user1;
    req.userId = testUsers.user1.id;
    next();
  }),
}));

describe('Match Results Controller', () => {
  let app: Express;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/events', authenticate, matchResultRoutes);
    app.use('/match-results', authenticate, matchResultRoutes);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /events/:id/match-result', () => {
    it('should submit match result', async () => {
      const { submitMatchResult } = require('../../match-results/match-results.service');
      submitMatchResult.mockResolvedValue({
        id: 'result_123',
        status: 'SUBMITTED',
      });

      const response = await request(app)
        .post('/events/event_123/match-result')
        .send({
          team1: ['user1', 'user2'],
          team2: ['user3', 'user4'],
          sets: [
            { team1_score: 6, team2_score: 4 },
            { team1_score: 6, team2_score: 3 },
          ],
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.match_result).toBeDefined();
    });
  });

  describe('POST /match-results/:id/confirm', () => {
    it('should confirm match result', async () => {
      const { confirmMatchResult } = require('../../match-results/match-results.service');
      confirmMatchResult.mockResolvedValue({
        id: 'result_123',
        status: 'CONFIRMED',
      });

      const response = await request(app)
        .post('/match-results/result_123/confirm')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.match_result).toBeDefined();
    });
  });
});
