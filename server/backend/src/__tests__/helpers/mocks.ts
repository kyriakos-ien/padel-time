import Stripe from 'stripe';
import { Twilio } from 'twilio';

/**
 * Mock Stripe client for unit tests
 */
export class MockStripe {
  paymentIntents = {
    create: jest.fn<Promise<Stripe.PaymentIntent>, [Stripe.PaymentIntentCreateParams]>(),
  };

  refunds = {
    create: jest.fn<Promise<Stripe.Refund>, [Stripe.RefundCreateParams]>(),
  };

  transfers = {
    create: jest.fn<Promise<Stripe.Transfer>, [Stripe.TransferCreateParams]>(),
  };

  webhooks = {
    constructEvent: jest.fn<Stripe.Event, [string | Buffer, string, string]>(),
  };

  reset() {
    this.paymentIntents.create.mockReset();
    this.refunds.create.mockReset();
    this.transfers.create.mockReset();
    this.webhooks.constructEvent.mockReset();
  }
}

/**
 * Mock Twilio client for unit tests
 */
export class MockTwilio {
  messages = {
    create: jest.fn<Promise<any>, [any]>(),
  };

  reset() {
    this.messages.create.mockReset();
  }
}

/**
 * Mock Google OAuth2Client for unit tests
 */
export class MockGoogleOAuth2Client {
  verifyIdToken = jest.fn();

  reset() {
    this.verifyIdToken.mockReset();
  }
}

/**
 * Create a mock Stripe PaymentIntent
 */
export function createMockPaymentIntent(
  overrides?: Partial<Stripe.PaymentIntent>
): Stripe.PaymentIntent {
  return {
    id: 'pi_test_123',
    object: 'payment_intent',
    amount: 4000,
    currency: 'eur',
    status: 'requires_payment_method',
    client_secret: 'pi_test_123_secret_abc',
    created: Math.floor(Date.now() / 1000),
    metadata: {},
    ...overrides,
  } as Stripe.PaymentIntent;
}

/**
 * Create a mock Stripe Refund
 */
export function createMockRefund(overrides?: Partial<Stripe.Refund>): Stripe.Refund {
  return {
    id: 're_test_123',
    object: 'refund',
    amount: 4000,
    currency: 'eur',
    status: 'succeeded',
    payment_intent: 'pi_test_123',
    created: Math.floor(Date.now() / 1000),
    ...overrides,
  } as Stripe.Refund;
}

/**
 * Create a mock Stripe Transfer
 */
export function createMockTransfer(overrides?: Partial<Stripe.Transfer>): Stripe.Transfer {
  return {
    id: 'tr_test_123',
    object: 'transfer',
    amount: 3600,
    currency: 'eur',
    destination: 'acct_test_123',
    created: Math.floor(Date.now() / 1000),
    ...overrides,
  } as Stripe.Transfer;
}

/**
 * Create a mock Stripe Webhook Event
 */
export function createMockWebhookEvent(
  type: string,
  data: any
): Stripe.Event {
  return {
    id: 'evt_test_123',
    object: 'event',
    type,
    data: {
      object: data,
    },
    created: Math.floor(Date.now() / 1000),
    livemode: false,
    pending_webhooks: 0,
    request: {
      id: 'req_test_123',
      idempotency_key: null,
    },
  } as Stripe.Event;
}

/**
 * Mock Google token verification response
 */
export function createMockGoogleTokenPayload(overrides?: any) {
  return {
    sub: 'google_user_123',
    email: 'test@example.com',
    email_verified: true,
    given_name: 'Test',
    family_name: 'User',
    name: 'Test User',
    picture: 'https://example.com/avatar.jpg',
    ...overrides,
  };
}

/**
 * Mock Twilio message response
 */
export function createMockTwilioMessage(overrides?: any) {
  return {
    sid: 'SM1234567890',
    status: 'queued',
    to: '+1234567890',
    from: '+0987654321',
    body: 'Your PadelTime verification code is: 123456',
    ...overrides,
  };
}
