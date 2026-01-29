import request from 'supertest';
import express, { Express } from 'express';
import eventRoutes from '../../events/events.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { testSupabase, setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';
import { testUsers } from '../helpers/fixtures';

// Mock services
jest.mock('../../events/events.service', () => ({
  createEvent: jest.fn(),
  joinEvent: jest.fn(),
  cancelParticipation: jest.fn(),
  creatorCancel: jest.fn(),
  switchTeam: jest.fn(),
  confirmJoinPayment: jest.fn(),
  getAvailableEvents: jest.fn(),
  getEventById: jest.fn(),
  getMyEvents: jest.fn(),
  getEventRequiringScore: jest.fn(),
}));

// Mock auth middleware
jest.mock('../../middleware/auth.middleware', () => ({
  authenticate: jest.fn((req, res, next) => {
    req.user = testUsers.user1;
    req.userId = testUsers.user1.id;
    next();
  }),
}));

describe('Events Controller', () => {
  let app: Express;

  beforeAll(async () => {
    await setupTestDatabase();
    app = express();
    app.use(express.json());
    app.use('/events', authenticate, eventRoutes);
  });

  beforeEach(async () => {
    await resetDatabase();
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('POST /events', () => {
    it('should create public game event', async () => {
      const { createEvent } = require('../../events/events.service');
      createEvent.mockResolvedValue({
        event: { id: 'event_123', status: 'OPEN' },
        booking: { id: 'booking_123' },
        paymentIntent: { id: 'pi_test_123' },
      });

      const response = await request(app)
        .post('/events')
        .send({
          slot_id: 'slot_123',
          gender_rule: 'MIXED',
          match_type: 'COMPETITIVE',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.event).toBeDefined();
    });
  });

  describe('POST /events/:id/join', () => {
    it('should allow user to join event', async () => {
      const { joinEvent } = require('../../events/events.service');
      joinEvent.mockResolvedValue({
        participant: { id: 'participant_123' },
        paymentIntent: { id: 'pi_test_123' },
      });

      const response = await request(app)
        .post('/events/event_123/join')
        .send({ team: 'TEAM2' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.participant).toBeDefined();
    });
  });

  describe('GET /events', () => {
    it('should return available events', async () => {
      const { getAvailableEvents } = require('../../events/events.service');
      getAvailableEvents.mockResolvedValue([
        { id: 'event_123', status: 'OPEN' },
      ]);

      const response = await request(app)
        .get('/events')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.events).toBeDefined();
    });
  });

  describe('GET /events/my', () => {
    it('should return user events', async () => {
      const { getMyEvents } = require('../../events/events.service');
      getMyEvents.mockResolvedValue([
        { id: 'event_123', is_creator: true },
      ]);

      const response = await request(app)
        .get('/events/my')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.events).toBeDefined();
    });
  });
});
