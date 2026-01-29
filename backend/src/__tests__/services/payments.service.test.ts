import {
  createPaymentIntent,
  createRefund,
  createTransfer,
  constructWebhookEvent,
} from '../../payments/stripe.service';
import Stripe from 'stripe';

// Mock Stripe
const mockStripe = {
  paymentIntents: {
    create: jest.fn(),
  },
  refunds: {
    create: jest.fn(),
  },
  transfers: {
    create: jest.fn(),
  },
  webhooks: {
    constructEvent: jest.fn(),
  },
};

jest.mock('stripe', () => {
  return jest.fn().mockImplementation(() => mockStripe);
});

describe('Payments Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createPaymentIntent', () => {
    it('should create Stripe PaymentIntent', async () => {
      const mockPaymentIntent: Stripe.PaymentIntent = {
        id: 'pi_test_123',
        object: 'payment_intent',
        amount: 4000,
        currency: 'eur',
        status: 'requires_payment_method',
        client_secret: 'pi_test_123_secret',
        created: Math.floor(Date.now() / 1000),
        metadata: {},
      } as Stripe.PaymentIntent;

      mockStripe.paymentIntents.create.mockResolvedValue(mockPaymentIntent);

      const result = await createPaymentIntent({
        amount: 4000,
        currency: 'EUR',
        userId: 'user_123',
        bookingId: 'booking_123',
        description: 'Test booking',
      });

      expect(result).toBeDefined();
      expect(result.id).toBe('pi_test_123');
      expect(mockStripe.paymentIntents.create).toHaveBeenCalledWith({
        amount: 4000,
        currency: 'eur',
        metadata: {
          user_id: 'user_123',
          booking_id: 'booking_123',
          event_id: '',
        },
        description: 'Test booking',
        automatic_payment_methods: {
          enabled: true,
        },
      });
    });
  });

  describe('createRefund', () => {
    it('should create Stripe refund', async () => {
      const mockRefund: Stripe.Refund = {
        id: 're_test_123',
        object: 'refund',
        amount: 4000,
        currency: 'eur',
        status: 'succeeded',
        payment_intent: 'pi_test_123',
        created: Math.floor(Date.now() / 1000),
      } as Stripe.Refund;

      mockStripe.refunds.create.mockResolvedValue(mockRefund);

      const result = await createRefund('pi_test_123');

      expect(result).toBeDefined();
      expect(result.id).toBe('re_test_123');
      expect(mockStripe.refunds.create).toHaveBeenCalledWith({
        payment_intent: 'pi_test_123',
      });
    });

    it('should create partial refund when amount specified', async () => {
      const mockRefund: Stripe.Refund = {
        id: 're_test_123',
        object: 'refund',
        amount: 2000,
        currency: 'eur',
        status: 'succeeded',
        payment_intent: 'pi_test_123',
        created: Math.floor(Date.now() / 1000),
      } as Stripe.Refund;

      mockStripe.refunds.create.mockResolvedValue(mockRefund);

      const result = await createRefund('pi_test_123', 2000);

      expect(mockStripe.refunds.create).toHaveBeenCalledWith({
        payment_intent: 'pi_test_123',
        amount: 2000,
      });
    });
  });

  describe('createTransfer', () => {
    it('should create Stripe Connect transfer', async () => {
      const mockTransfer: Stripe.Transfer = {
        id: 'tr_test_123',
        object: 'transfer',
        amount: 3600,
        currency: 'eur',
        destination: 'acct_test_123',
        created: Math.floor(Date.now() / 1000),
      } as Stripe.Transfer;

      mockStripe.transfers.create.mockResolvedValue(mockTransfer);

      const result = await createTransfer(3600, 'acct_test_123', {
        club_id: 'club_123',
      });

      expect(result).toBeDefined();
      expect(result.id).toBe('tr_test_123');
      expect(mockStripe.transfers.create).toHaveBeenCalledWith({
        amount: 3600,
        currency: 'eur',
        destination: 'acct_test_123',
        metadata: {
          club_id: 'club_123',
        },
      });
    });
  });

  describe('constructWebhookEvent', () => {
    it('should construct webhook event from payload and signature', () => {
      const mockEvent: Stripe.Event = {
        id: 'evt_test_123',
        object: 'event',
        type: 'payment_intent.succeeded',
        data: {
          object: {},
        },
        created: Math.floor(Date.now() / 1000),
        livemode: false,
        pending_webhooks: 0,
        request: {
          id: 'req_test_123',
          idempotency_key: null,
        },
      } as Stripe.Event;

      mockStripe.webhooks.constructEvent.mockReturnValue(mockEvent);

      const result = constructWebhookEvent('payload', 'signature');

      expect(result).toBeDefined();
      expect(result.id).toBe('evt_test_123');
      expect(mockStripe.webhooks.constructEvent).toHaveBeenCalledWith(
        'payload',
        'signature',
        process.env.STRIPE_WEBHOOK_SECRET
      );
    });

    it('should throw error when signature is invalid', () => {
      mockStripe.webhooks.constructEvent.mockImplementation(() => {
        throw new Error('Invalid signature');
      });

      expect(() => {
        constructWebhookEvent('payload', 'invalid_signature');
      }).toThrow();
    });
  });
});
