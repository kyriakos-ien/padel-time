import request from 'supertest';
import express, { Express } from 'express';
import webhookRoutes from '../../payments/webhooks.controller';
import { testSupabase, setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';

// Mock Stripe service
jest.mock('../../payments/stripe.service', () => ({
  constructWebhookEvent: jest.fn(),
  default: {
    paymentIntents: {
      retrieve: jest.fn(),
    },
  },
}));

// Mock bookings service
jest.mock('../../bookings/bookings.service', () => ({
  createPrivateBooking: jest.fn(),
}));

describe('Webhooks Controller', () => {
  let app: Express;

  beforeAll(async () => {
    await setupTestDatabase();
    app = express();
    app.use('/webhooks', express.raw({ type: 'application/json' }), webhookRoutes);
  });

  beforeEach(async () => {
    await resetDatabase();
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('POST /webhooks/stripe', () => {
    it('should handle payment_intent.succeeded event', async () => {
      const { constructWebhookEvent } = require('../../payments/stripe.service');
      constructWebhookEvent.mockReturnValue({
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: 'pi_test_123',
            metadata: {
              booking_id: 'booking_123',
            },
          },
        },
      });

      const response = await request(app)
        .post('/webhooks/stripe')
        .set('stripe-signature', 'test-signature')
        .send(JSON.stringify({ type: 'payment_intent.succeeded' }))
        .expect(200);

      expect(response.body.received).toBe(true);
    });

    it('should handle payment_intent.payment_failed event', async () => {
      const { constructWebhookEvent } = require('../../payments/stripe.service');
      constructWebhookEvent.mockReturnValue({
        type: 'payment_intent.payment_failed',
        data: {
          object: {
            id: 'pi_test_123',
          },
        },
      });

      const response = await request(app)
        .post('/webhooks/stripe')
        .set('stripe-signature', 'test-signature')
        .send(JSON.stringify({ type: 'payment_intent.payment_failed' }))
        .expect(200);

      expect(response.body.received).toBe(true);
    });

    it('should return error when signature is invalid', async () => {
      const { constructWebhookEvent } = require('../../payments/stripe.service');
      constructWebhookEvent.mockImplementation(() => {
        throw new Error('Invalid signature');
      });

      await request(app)
        .post('/webhooks/stripe')
        .set('stripe-signature', 'invalid-signature')
        .send(JSON.stringify({ type: 'payment_intent.succeeded' }))
        .expect(400);
    });
  });
});
