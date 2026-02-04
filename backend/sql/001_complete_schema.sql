-- ============================================================================
-- PadelTime Complete Database Schema
-- ============================================================================
-- PostgreSQL + PostGIS
-- Run this in Supabase SQL Editor for a fresh setup
-- Generated: 2026-01-13

-- ============================================================================
-- EXTENSIONS
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "citext";

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE user_role AS ENUM ('USER', 'CLUB_OWNER', 'ADMIN');
CREATE TYPE gender AS ENUM ('MALE', 'FEMALE');
CREATE TYPE court_type AS ENUM ('INDOOR', 'OUTDOOR');
CREATE TYPE slot_status AS ENUM ('AVAILABLE', 'HELD', 'RESERVED_PUBLIC', 'BOOKED', 'BLOCKED');
CREATE TYPE booking_type AS ENUM ('PRIVATE', 'PUBLIC_EVENT');
CREATE TYPE booking_status AS ENUM ('PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'EXPIRED', 'REFUNDED');
CREATE TYPE event_status AS ENUM ('OPEN', 'FULL', 'CONFIRMED', 'EXPIRED', 'CANCELLED');
CREATE TYPE gender_rule AS ENUM ('MIXED', 'SAME_GENDER');
CREATE TYPE payment_status AS ENUM ('REQUIRES_ACTION', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'REFUNDED');
CREATE TYPE participant_status AS ENUM ('ACTIVE', 'CANCELLED', 'NO_SHOW');
CREATE TYPE participant_team AS ENUM ('TEAM1', 'TEAM2');
CREATE TYPE match_result_status AS ENUM ('DRAFT', 'SUBMITTED', 'CONFIRMED', 'DISPUTED');
CREATE TYPE match_type AS ENUM ('COMPETITIVE', 'FRIENDLY');
CREATE TYPE payout_status AS ENUM ('PENDING', 'PAID', 'FAILED');
CREATE TYPE auth_provider AS ENUM ('PHONE', 'APPLE', 'GOOGLE', 'EMAIL');

-- ============================================================================
-- TABLES
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Users
-- ----------------------------------------------------------------------------

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email CITEXT UNIQUE,
    phone_number TEXT UNIQUE,
    phone_verified_at TIMESTAMPTZ,
    password_hash TEXT,
    gender gender NOT NULL,
    role user_role NOT NULL DEFAULT 'USER',

    -- Preferences
    strong_hand TEXT,
    preferred_court_side TEXT,
    preferred_time_of_day TEXT,

    -- Stats
    level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1 AND level <= 10),
    points INTEGER NOT NULL DEFAULT 0,
    trust_score NUMERIC(4,2) NOT NULL DEFAULT 5.00 CHECK (trust_score >= 0 AND trust_score <= 10),

    -- Metadata
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_phone ON users(phone_number) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_email ON users(email) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_email_auth ON users(email) WHERE email IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_users_level ON users(level);

COMMENT ON TABLE users IS 'Platform users (players, club owners, admins)';
COMMENT ON COLUMN users.password_hash IS 'Bcrypt hashed password for email authentication';

-- ----------------------------------------------------------------------------
-- User Auth Identities (for account linking)
-- ----------------------------------------------------------------------------

CREATE TABLE user_auth_identities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider auth_provider NOT NULL,
    provider_subject TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE(provider, provider_subject)
);

CREATE INDEX idx_user_auth_identities_user_id ON user_auth_identities(user_id);

-- ----------------------------------------------------------------------------
-- Clubs
-- ----------------------------------------------------------------------------

CREATE TABLE clubs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    owner_user_id UUID NOT NULL REFERENCES users(id),
    name TEXT NOT NULL,
    description TEXT,
    address TEXT NOT NULL,
    city TEXT NOT NULL,
    country TEXT NOT NULL,
    postal_code TEXT,
    timezone TEXT NOT NULL,
    location GEOGRAPHY(POINT, 4326) NOT NULL,
    phone TEXT,
    email TEXT,
    website TEXT,
    facebook_url TEXT,
    instagram_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_clubs_location ON clubs USING GIST(location);
CREATE INDEX idx_clubs_owner ON clubs(owner_user_id);
CREATE INDEX idx_clubs_city ON clubs(city) WHERE is_active = TRUE;
CREATE INDEX idx_clubs_email ON clubs(email) WHERE email IS NOT NULL;

COMMENT ON TABLE clubs IS 'Padel clubs/venues with geographic location';
COMMENT ON COLUMN clubs.description IS 'Club description/about text';
COMMENT ON COLUMN clubs.phone IS 'Contact phone number';
COMMENT ON COLUMN clubs.email IS 'Contact email address';
COMMENT ON COLUMN clubs.postal_code IS 'Postal/ZIP code';
COMMENT ON COLUMN clubs.website IS 'Club website URL';
COMMENT ON COLUMN clubs.facebook_url IS 'Facebook page URL';
COMMENT ON COLUMN clubs.instagram_url IS 'Instagram profile URL';

-- ----------------------------------------------------------------------------
-- Courts
-- ----------------------------------------------------------------------------

CREATE TABLE courts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type court_type NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_courts_club_id ON courts(club_id);

COMMENT ON TABLE courts IS 'Individual courts within clubs';

-- ----------------------------------------------------------------------------
-- Club Open Hours
-- ----------------------------------------------------------------------------

CREATE TABLE club_open_hours (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    weekday INTEGER NOT NULL CHECK (weekday >= 0 AND weekday <= 6),
    open_time TIME NOT NULL,
    close_time TIME NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CHECK (close_time > open_time)
);

CREATE INDEX idx_club_open_hours_club_weekday ON club_open_hours(club_id, weekday);

-- ----------------------------------------------------------------------------
-- Court Slots (90-minute slots)
-- ----------------------------------------------------------------------------

CREATE TABLE court_slots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    court_id UUID NOT NULL REFERENCES courts(id) ON DELETE CASCADE,
    start_at TIMESTAMPTZ NOT NULL,
    end_at TIMESTAMPTZ NOT NULL,
    status slot_status NOT NULL DEFAULT 'AVAILABLE',
    hold_expires_at TIMESTAMPTZ,
    booking_id UUID,
    event_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT unique_court_slot UNIQUE (court_id, start_at),
    CONSTRAINT check_slot_duration CHECK (end_at = start_at + INTERVAL '90 minutes')
);

CREATE INDEX idx_court_slots_court_start ON court_slots(court_id, start_at, status);
CREATE INDEX idx_court_slots_available ON court_slots(court_id, start_at) WHERE status = 'AVAILABLE';
CREATE INDEX idx_court_slots_hold_expiry ON court_slots(hold_expires_at) WHERE status = 'HELD';
CREATE INDEX idx_court_slots_court_start_status ON court_slots(court_id, start_at, status) WHERE status = 'AVAILABLE';

COMMENT ON TABLE court_slots IS 'Generated 90-minute time slots for court bookings';

-- ----------------------------------------------------------------------------
-- Pricing Rules
-- ----------------------------------------------------------------------------

CREATE TABLE pricing_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    court_id UUID REFERENCES courts(id) ON DELETE CASCADE,
    weekday INTEGER CHECK (weekday >= 0 AND weekday <= 6),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    price_total INTEGER NOT NULL CHECK (price_total >= 0),
    currency CHAR(3) NOT NULL DEFAULT 'EUR',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CHECK (end_time > start_time)
);

CREATE INDEX idx_pricing_rules_club ON pricing_rules(club_id, court_id, weekday);

-- ----------------------------------------------------------------------------
-- Bookings
-- ----------------------------------------------------------------------------

CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type booking_type NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id),
    club_id UUID NOT NULL REFERENCES clubs(id),
    court_id UUID NOT NULL REFERENCES courts(id),
    slot_id UUID NOT NULL REFERENCES court_slots(id),
    start_at TIMESTAMPTZ NOT NULL,
    end_at TIMESTAMPTZ NOT NULL,
    status booking_status NOT NULL DEFAULT 'PENDING_PAYMENT',
    price_total INTEGER NOT NULL CHECK (price_total >= 0),
    currency CHAR(3) NOT NULL DEFAULT 'EUR',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bookings_user ON bookings(user_id, created_at);
CREATE INDEX idx_bookings_club ON bookings(club_id, start_at);
CREATE INDEX idx_bookings_slot ON bookings(slot_id);
CREATE INDEX idx_bookings_status ON bookings(status);
CREATE INDEX idx_bookings_user_status_start ON bookings(user_id, status, start_at DESC);

COMMENT ON TABLE bookings IS 'Private bookings and public event bookings';

-- ----------------------------------------------------------------------------
-- Events (Public Games)
-- ----------------------------------------------------------------------------

CREATE TABLE events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_id UUID UNIQUE NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    club_id UUID NOT NULL REFERENCES clubs(id),
    court_id UUID NOT NULL REFERENCES courts(id),
    slot_id UUID NOT NULL REFERENCES court_slots(id),
    creator_user_id UUID NOT NULL REFERENCES users(id),
    gender_rule gender_rule NOT NULL,
    required_level INTEGER NOT NULL CHECK (required_level >= 1 AND required_level <= 10),
    match_type match_type NOT NULL DEFAULT 'COMPETITIVE',
    join_deadline_at TIMESTAMPTZ NOT NULL,
    slots_total INTEGER NOT NULL DEFAULT 4 CHECK (slots_total = 4),
    slots_filled INTEGER NOT NULL DEFAULT 0 CHECK (slots_filled >= 0 AND slots_filled <= 4),
    male_count INTEGER NOT NULL DEFAULT 0 CHECK (male_count >= 0 AND male_count <= 4),
    female_count INTEGER NOT NULL DEFAULT 0 CHECK (female_count >= 0 AND female_count <= 4),
    status event_status NOT NULL DEFAULT 'OPEN',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CHECK (male_count + female_count = slots_filled)
);

CREATE INDEX idx_events_status_deadline ON events(status, join_deadline_at);
CREATE INDEX idx_events_club ON events(club_id, join_deadline_at);
CREATE INDEX idx_events_creator ON events(creator_user_id);
CREATE INDEX idx_events_level_status_deadline ON events(required_level, status, join_deadline_at);

COMMENT ON TABLE events IS 'Public games requiring 4 players';
COMMENT ON COLUMN events.match_type IS 'Type of match: COMPETITIVE affects player points/rankings, FRIENDLY does not';

-- ----------------------------------------------------------------------------
-- Event Participants
-- ----------------------------------------------------------------------------

CREATE TABLE event_participants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id),
    status participant_status NOT NULL DEFAULT 'ACTIVE',
    team participant_team,
    payment_id UUID,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancelled_at TIMESTAMPTZ,

    UNIQUE(event_id, user_id)
);

CREATE INDEX idx_event_participants_event ON event_participants(event_id, joined_at);
CREATE INDEX idx_event_participants_user ON event_participants(user_id);
CREATE INDEX idx_event_participants_event_team ON event_participants(event_id, team);

COMMENT ON TABLE event_participants IS 'Players who joined public games';
COMMENT ON COLUMN event_participants.team IS 'Team assignment for the participant (TEAM1 or TEAM2). Nullable for flexibility.';

-- ----------------------------------------------------------------------------
-- Payments
-- ----------------------------------------------------------------------------

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id),
    booking_id UUID REFERENCES bookings(id),
    event_id UUID REFERENCES events(id),
    amount INTEGER NOT NULL CHECK (amount >= 0),
    currency CHAR(3) NOT NULL DEFAULT 'EUR',
    status payment_status NOT NULL DEFAULT 'REQUIRES_ACTION',
    stripe_payment_intent_id TEXT UNIQUE NOT NULL,
    stripe_refund_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payments_user ON payments(user_id, created_at);
CREATE INDEX idx_payments_booking ON payments(booking_id);
CREATE INDEX idx_payments_event ON payments(event_id);
CREATE INDEX idx_payments_stripe_pi ON payments(stripe_payment_intent_id);

COMMENT ON TABLE payments IS 'Stripe payment records';

-- ----------------------------------------------------------------------------
-- Stripe Webhook Events (for idempotency)
-- ----------------------------------------------------------------------------

CREATE TABLE stripe_webhook_events (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stripe_webhook_events_processed ON stripe_webhook_events(processed_at);

-- ----------------------------------------------------------------------------
-- Payouts (weekly to clubs)
-- ----------------------------------------------------------------------------

CREATE TABLE payouts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    club_id UUID NOT NULL REFERENCES clubs(id),
    week_start DATE NOT NULL,
    week_end DATE NOT NULL,
    amount_gross INTEGER NOT NULL CHECK (amount_gross >= 0),
    amount_platform_fee INTEGER NOT NULL CHECK (amount_platform_fee >= 0),
    amount_net INTEGER NOT NULL CHECK (amount_net >= 0),
    status payout_status NOT NULL DEFAULT 'PENDING',
    stripe_transfer_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE(club_id, week_start, week_end),
    CHECK (amount_net = amount_gross - amount_platform_fee)
);

CREATE INDEX idx_payouts_club ON payouts(club_id, week_start);
CREATE INDEX idx_payouts_status ON payouts(status);

COMMENT ON TABLE payouts IS 'Weekly payouts to club owners';

-- ----------------------------------------------------------------------------
-- Match Results
-- ----------------------------------------------------------------------------

CREATE TABLE match_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID REFERENCES events(id),
    booking_id UUID REFERENCES bookings(id),
    score JSONB NOT NULL,
    status match_result_status NOT NULL DEFAULT 'DRAFT',
    submitted_by_user_id UUID NOT NULL REFERENCES users(id),
    confirmed_by_user_ids UUID[] NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CHECK (event_id IS NOT NULL OR booking_id IS NOT NULL)
);

CREATE INDEX idx_match_results_event ON match_results(event_id);
CREATE INDEX idx_match_results_booking ON match_results(booking_id);
CREATE INDEX idx_match_results_status ON match_results(status);

COMMENT ON TABLE match_results IS 'Post-game results and scores';

-- ----------------------------------------------------------------------------
-- Audit Logs
-- ----------------------------------------------------------------------------

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    actor_user_id UUID REFERENCES users(id),
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_actor ON audit_logs(actor_user_id, created_at);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at);

COMMENT ON TABLE audit_logs IS 'Audit trail for all critical operations';

-- ============================================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================================

-- Update updated_at timestamp automatically
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_clubs_updated_at BEFORE UPDATE ON clubs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_courts_updated_at BEFORE UPDATE ON courts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_court_slots_updated_at BEFORE UPDATE ON court_slots
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_bookings_updated_at BEFORE UPDATE ON bookings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_events_updated_at BEFORE UPDATE ON events
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_match_results_updated_at BEFORE UPDATE ON match_results
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- PostGIS Geo Search Function
CREATE OR REPLACE FUNCTION find_nearby_clubs(
  search_lat DOUBLE PRECISION,
  search_lng DOUBLE PRECISION,
  radius_meters INTEGER
)
RETURNS TABLE (
  id UUID,
  name TEXT,
  address TEXT,
  city TEXT,
  country TEXT,
  distance_meters DOUBLE PRECISION,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    c.id,
    c.name,
    c.address,
    c.city,
    c.country,
    ST_Distance(
      c.location,
      ST_SetSRID(ST_MakePoint(search_lng, search_lat), 4326)::geography
    ) AS distance_meters,
    ST_Y(c.location::geometry) AS lat,
    ST_X(c.location::geometry) AS lng
  FROM clubs c
  WHERE
    c.is_active = true
    AND ST_DWithin(
      c.location,
      ST_SetSRID(ST_MakePoint(search_lng, search_lat), 4326)::geography,
      radius_meters
    )
  ORDER BY distance_meters ASC;
END;
$$ LANGUAGE plpgsql;

-- Slot Locking Function (for atomic booking operations)
CREATE OR REPLACE FUNCTION lock_slot_for_booking(slot_id UUID)
RETURNS TABLE (
  id UUID,
  court_id UUID,
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  status slot_status
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    cs.id,
    cs.court_id,
    cs.start_at,
    cs.end_at,
    cs.status
  FROM court_slots cs
  WHERE cs.id = slot_id
  FOR UPDATE;
END;
$$ LANGUAGE plpgsql;

-- Function to get user's upcoming bookings count
CREATE OR REPLACE FUNCTION get_user_upcoming_bookings_count(user_uuid UUID)
RETURNS INTEGER AS $$
DECLARE
  booking_count INTEGER;
BEGIN
  SELECT COUNT(*)
  INTO booking_count
  FROM bookings
  WHERE user_id = user_uuid
    AND start_at >= NOW()
    AND status IN ('CONFIRMED', 'PENDING_PAYMENT');

  RETURN booking_count;
END;
$$ LANGUAGE plpgsql;

-- Function to check if user can join event (all validations)
CREATE OR REPLACE FUNCTION can_user_join_event(
  user_uuid UUID,
  event_uuid UUID
)
RETURNS BOOLEAN AS $$
DECLARE
  user_rec RECORD;
  event_rec RECORD;
  already_joined BOOLEAN;
BEGIN
  -- Get user details
  SELECT level, gender INTO user_rec
  FROM users
  WHERE id = user_uuid;

  -- Get event details
  SELECT
    required_level,
    gender_rule,
    status,
    slots_filled,
    male_count,
    female_count,
    join_deadline_at
  INTO event_rec
  FROM events
  WHERE id = event_uuid;

  -- Check if already joined
  SELECT EXISTS(
    SELECT 1 FROM event_participants
    WHERE event_id = event_uuid AND user_id = user_uuid
  ) INTO already_joined;

  -- Validate
  IF already_joined THEN
    RETURN FALSE;
  END IF;

  IF event_rec.status != 'OPEN' THEN
    RETURN FALSE;
  END IF;

  IF NOW() > event_rec.join_deadline_at THEN
    RETURN FALSE;
  END IF;

  IF event_rec.slots_filled >= 4 THEN
    RETURN FALSE;
  END IF;

  IF user_rec.level != event_rec.required_level THEN
    RETURN FALSE;
  END IF;

  -- Gender validation for MIXED events
  IF event_rec.gender_rule = 'MIXED' THEN
    IF user_rec.gender = 'MALE' AND event_rec.male_count >= 2 THEN
      RETURN FALSE;
    END IF;
    IF user_rec.gender = 'FEMALE' AND event_rec.female_count >= 2 THEN
      RETURN FALSE;
    END IF;
  END IF;

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION find_nearby_clubs IS 'Find clubs within radius using PostGIS ST_DWithin';
COMMENT ON FUNCTION lock_slot_for_booking IS 'Lock slot row for atomic booking operations';
COMMENT ON FUNCTION can_user_join_event IS 'Check if user meets all requirements to join an event';

-- ============================================================================
-- HELPER VIEWS
-- ============================================================================

-- View for upcoming bookings with club/court details
CREATE OR REPLACE VIEW upcoming_bookings AS
SELECT
  b.id,
  b.user_id,
  b.type,
  b.status,
  b.start_at,
  b.end_at,
  b.price_total,
  b.currency,
  c.name AS club_name,
  c.address AS club_address,
  ct.name AS court_name,
  ct.type AS court_type
FROM bookings b
JOIN clubs c ON b.club_id = c.id
JOIN courts ct ON b.court_id = ct.id
WHERE b.start_at >= NOW()
  AND b.status IN ('CONFIRMED', 'PENDING_PAYMENT')
ORDER BY b.start_at ASC;

-- View for active public events
CREATE OR REPLACE VIEW active_events AS
SELECT
  e.id,
  e.creator_user_id,
  e.gender_rule,
  e.required_level,
  e.match_type,
  e.slots_total,
  e.slots_filled,
  e.male_count,
  e.female_count,
  e.status,
  e.join_deadline_at,
  b.start_at,
  b.end_at,
  b.price_total,
  b.currency,
  c.name AS club_name,
  c.city,
  ct.name AS court_name
FROM events e
JOIN bookings b ON e.booking_id = b.id
JOIN clubs c ON e.club_id = c.id
JOIN courts ct ON e.court_id = ct.id
WHERE e.status = 'OPEN'
  AND e.join_deadline_at >= NOW()
ORDER BY e.join_deadline_at ASC;

-- ============================================================================
-- COMPLETE!
-- ============================================================================

SELECT 'PadelTime database schema created successfully!' AS status;
