-- Additional helper functions and procedures for PadelTime

-- ============================================================================
-- PostGIS Geo Search Function
-- ============================================================================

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
  location GEOGRAPHY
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
    c.location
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

-- ============================================================================
-- Slot Locking Function (for atomic booking operations)
-- ============================================================================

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

-- ============================================================================
-- Helper Views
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
-- Indexes for Performance
-- ============================================================================

-- Additional composite indexes for common queries
CREATE INDEX IF NOT EXISTS idx_bookings_user_status_start 
  ON bookings(user_id, status, start_at DESC);

CREATE INDEX IF NOT EXISTS idx_events_level_status_deadline 
  ON events(required_level, status, join_deadline_at);

CREATE INDEX IF NOT EXISTS idx_court_slots_court_start_status 
  ON court_slots(court_id, start_at, status) 
  WHERE status = 'AVAILABLE';

-- ============================================================================
-- Utility Functions
-- ============================================================================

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
