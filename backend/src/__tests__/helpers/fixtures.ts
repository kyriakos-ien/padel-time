import { randomUUID } from 'crypto';

// Generate UUIDs for test data
export const generateId = () => randomUUID();

// Test user fixtures
export const testUsers = {
  user1: {
    id: generateId(),
    first_name: 'John',
    last_name: 'Doe',
    email: 'john.doe@test.com',
    phone_number: '+1234567890',
    phone_verified_at: new Date().toISOString(),
    gender: 'MALE' as const,
    role: 'USER' as const,
    level: 5,
    points: 100,
    trust_score: 5.0,
    created_at: new Date().toISOString(),
  },
  user2: {
    id: generateId(),
    first_name: 'Jane',
    last_name: 'Smith',
    email: 'jane.smith@test.com',
    phone_number: '+1234567891',
    phone_verified_at: new Date().toISOString(),
    gender: 'FEMALE' as const,
    role: 'USER' as const,
    level: 5,
    points: 80,
    trust_score: 5.0,
    created_at: new Date().toISOString(),
  },
  user3: {
    id: generateId(),
    first_name: 'Bob',
    last_name: 'Johnson',
    email: 'bob.johnson@test.com',
    phone_number: '+1234567892',
    phone_verified_at: new Date().toISOString(),
    gender: 'MALE' as const,
    role: 'USER' as const,
    level: 3,
    points: 50,
    trust_score: 5.0,
    created_at: new Date().toISOString(),
  },
  clubOwner: {
    id: generateId(),
    first_name: 'Club',
    last_name: 'Owner',
    email: 'owner@club.com',
    phone_number: '+1234567893',
    phone_verified_at: new Date().toISOString(),
    gender: 'MALE' as const,
    role: 'CLUB_OWNER' as const,
    level: 1,
    points: 0,
    trust_score: 5.0,
    created_at: new Date().toISOString(),
  },
};

// Test club fixtures
export const testClubs = {
  club1: {
    id: generateId(),
    owner_user_id: testUsers.clubOwner.id,
    name: 'Test Padel Club',
    address: '123 Test Street',
    city: 'Test City',
    country: 'USA',
    timezone: 'America/New_York',
    location: 'SRID=4326;POINT(-74.0060 40.7128)', // NYC coordinates
    is_active: true,
    created_at: new Date().toISOString(),
  },
};

// Test court fixtures
export const testCourts = {
  court1: {
    id: generateId(),
    club_id: testClubs.club1.id,
    name: 'Court 1',
    type: 'INDOOR' as const,
    is_active: true,
    created_at: new Date().toISOString(),
  },
  court2: {
    id: generateId(),
    club_id: testClubs.club1.id,
    name: 'Court 2',
    type: 'OUTDOOR' as const,
    is_active: true,
    created_at: new Date().toISOString(),
  },
};

// Test pricing rule fixtures
export const testPricingRules = {
  defaultRule: {
    id: generateId(),
    club_id: testClubs.club1.id,
    court_id: null, // Applies to all courts
    weekday: null, // Applies to all weekdays
    start_time: '00:00:00',
    end_time: '23:59:59',
    price_total: 4000, // 40.00 EUR in cents
    currency: 'EUR',
    created_at: new Date().toISOString(),
  },
  weekendRule: {
    id: generateId(),
    club_id: testClubs.club1.id,
    court_id: null,
    weekday: 0, // Sunday
    start_time: '00:00:00',
    end_time: '23:59:59',
    price_total: 5000, // 50.00 EUR in cents
    currency: 'EUR',
    created_at: new Date().toISOString(),
  },
};

// Test slot fixtures
export function createTestSlot(courtId: string, startAt: Date, status: 'AVAILABLE' | 'HELD' | 'BOOKED' | 'RESERVED_PUBLIC' = 'AVAILABLE') {
  const endAt = new Date(startAt.getTime() + 90 * 60 * 1000); // 90 minutes later
  return {
    id: generateId(),
    court_id: courtId,
    start_at: startAt.toISOString(),
    end_at: endAt.toISOString(),
    status,
    booking_id: null,
    event_id: null,
    hold_expires_at: status === 'HELD' ? new Date(Date.now() + 10 * 60 * 1000).toISOString() : null,
    created_at: new Date().toISOString(),
  };
}

// Test booking fixtures
export function createTestBooking(
  userId: string,
  clubId: string,
  courtId: string,
  slotId: string,
  startAt: Date,
  status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'CANCELLED' | 'REFUNDED' | 'EXPIRED' = 'CONFIRMED'
) {
  const endAt = new Date(startAt.getTime() + 90 * 60 * 1000);
  return {
    id: generateId(),
    type: 'PRIVATE' as const,
    user_id: userId,
    club_id: clubId,
    court_id: courtId,
    slot_id: slotId,
    start_at: startAt.toISOString(),
    end_at: endAt.toISOString(),
    status,
    price_total: 4000,
    currency: 'EUR',
    created_at: new Date().toISOString(),
  };
}

// Test event fixtures
export function createTestEvent(
  creatorId: string,
  bookingId: string,
  clubId: string,
  courtId: string,
  slotId: string,
  joinDeadline: Date,
  status: 'OPEN' | 'FULL' | 'CONFIRMED' | 'EXPIRED' | 'CANCELLED' = 'OPEN'
) {
  return {
    id: generateId(),
    booking_id: bookingId,
    club_id: clubId,
    court_id: courtId,
    slot_id: slotId,
    creator_user_id: creatorId,
    gender_rule: 'MIXED' as const,
    match_type: 'COMPETITIVE' as const,
    required_level: 5,
    join_deadline_at: joinDeadline.toISOString(),
    slots_total: 4,
    slots_filled: 1,
    male_count: 1,
    female_count: 0,
    status,
    created_at: new Date().toISOString(),
  };
}

// Test payment fixtures
export function createTestPayment(
  userId: string,
  bookingId: string | null,
  eventId: string | null,
  amount: number,
  status: 'REQUIRES_ACTION' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED' = 'SUCCEEDED'
) {
  return {
    id: generateId(),
    user_id: userId,
    booking_id: bookingId,
    event_id: eventId,
    amount,
    currency: 'EUR',
    status,
    stripe_payment_intent_id: `pi_test_${generateId()}`,
    stripe_refund_id: null,
    created_at: new Date().toISOString(),
  };
}

// Helper to get future date
export function getFutureDate(hoursFromNow: number): Date {
  return new Date(Date.now() + hoursFromNow * 60 * 60 * 1000);
}

// Helper to get past date
export function getPastDate(hoursAgo: number): Date {
  return new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
}
