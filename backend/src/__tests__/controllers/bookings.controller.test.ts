import request from 'supertest';
import express, { Express } from 'express';
import bookingRoutes from '../../bookings/bookings.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { testSupabase, setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';
import { testUsers } from '../helpers/fixtures';

// Mock services
jest.mock('../../bookings/bookings.service', () => ({
  createPrivateBooking: jest.fn(),
  cancelBooking: jest.fn(),
  getUserBookings: jest.fn(),
}));

// Mock auth middleware
jest.mock('../../middleware/auth.middleware', () => ({
  authenticate: jest.fn((req, res, next) => {
    req.user = testUsers.user1;
    req.userId = testUsers.user1.id;
    next();
  }),
}));

describe('Bookings Controller', () => {
  let app: Express;

  beforeAll(async () => {
    await setupTestDatabase();
    app = express();
    app.use(express.json());
    app.use('/bookings', authenticate, bookingRoutes);
  });

  beforeEach(async () => {
    await resetDatabase();
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('POST /bookings/private', () => {
    it('should create private booking', async () => {
      const { createPrivateBooking } = require('../../bookings/bookings.service');
      createPrivateBooking.mockResolvedValue({
        booking: {
          id: 'booking_123',
          type: 'PRIVATE',
          status: 'PENDING_PAYMENT',
        },
        paymentIntent: {
          id: 'pi_test_123',
          client_secret: 'pi_test_123_secret',
        },
      });

      const response = await request(app)
        .post('/bookings/private')
        .send({ slot_id: 'slot_123' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.booking).toBeDefined();
      expect(response.body.payment_intent).toBeDefined();
    });

    it('should return error when slot_id is missing', async () => {
      await request(app)
        .post('/bookings/private')
        .send({})
        .expect(400);
    });
  });

  describe('POST /bookings/:id/cancel', () => {
    it('should cancel booking', async () => {
      const { cancelBooking } = require('../../bookings/bookings.service');
      cancelBooking.mockResolvedValue({
        refundIssued: true,
        refundAmount: 4000,
      });

      const response = await request(app)
        .post('/bookings/booking_123/cancel')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.refund_issued).toBe(true);
      expect(response.body.refund_amount).toBe(4000);
    });
  });

  describe('GET /bookings', () => {
    it('should return user bookings', async () => {
      const { getUserBookings } = require('../../bookings/bookings.service');
      getUserBookings.mockResolvedValue([
        {
          id: 'booking_123',
          type: 'PRIVATE',
          status: 'CONFIRMED',
        },
      ]);

      const response = await request(app)
        .get('/bookings')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.bookings).toBeDefined();
      expect(Array.isArray(response.body.bookings)).toBe(true);
    });
  });
});
