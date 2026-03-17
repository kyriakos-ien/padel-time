-- Migration: Atomic club onboarding
-- Bundles club creation + hours + courts + pricing into a single transaction.
-- If any step fails, the entire operation rolls back — no orphaned clubs.

CREATE OR REPLACE FUNCTION onboard_club(
  p_owner_id UUID,
  p_club JSONB,
  p_location TEXT,         -- WKT string e.g. 'SRID=4326;POINT(lng lat)'
  p_hours JSONB,           -- Array of { weekday, open_time, close_time }
  p_courts JSONB,          -- Array of { name, type, sport? }
  p_pricing_rules JSONB    -- Array of { weekday?, start_time, end_time, price_total, currency? }
)
RETURNS TABLE (
  out_club_id UUID,
  out_club_name TEXT,
  out_created_at TIMESTAMPTZ
) AS $$
DECLARE
  v_club_id UUID;
  v_club_name TEXT;
  v_club_created_at TIMESTAMPTZ;
  v_court_record JSONB;
  v_slot_durations JSONB;
BEGIN
  -- Validate inputs
  IF p_club IS NULL OR p_club->>'name' IS NULL THEN
    RAISE EXCEPTION 'Club data with name is required';
  END IF;

  IF p_courts IS NULL OR jsonb_array_length(p_courts) < 1 THEN
    RAISE EXCEPTION 'At least one court is required';
  END IF;

  IF p_pricing_rules IS NULL OR jsonb_array_length(p_pricing_rules) < 1 THEN
    RAISE EXCEPTION 'At least one pricing rule is required';
  END IF;

  -- Parse slot_durations (default to [90] if not provided)
  v_slot_durations := COALESCE(p_club->'slot_durations', '[90]'::JSONB);

  -- 1. Insert the club
  INSERT INTO clubs (
    owner_user_id, name, description, address, city, country,
    postal_code, timezone, location, phone, email, website,
    facebook_url, instagram_url, slot_durations,
    is_active, setup_completed
  ) VALUES (
    p_owner_id,
    p_club->>'name',
    p_club->>'description',
    p_club->>'address',
    p_club->>'city',
    p_club->>'country',
    p_club->>'postal_code',
    p_club->>'timezone',
    ST_GeogFromText(p_location),
    p_club->>'phone',
    p_club->>'email',
    p_club->>'website',
    p_club->>'facebook_url',
    p_club->>'instagram_url',
    ARRAY(SELECT jsonb_array_elements_text(v_slot_durations)::INTEGER),
    TRUE,
    TRUE
  )
  RETURNING id, name, created_at
  INTO v_club_id, v_club_name, v_club_created_at;

  -- 2. Insert operating hours (skip if empty array)
  IF p_hours IS NOT NULL AND jsonb_array_length(p_hours) > 0 THEN
    INSERT INTO club_open_hours (club_id, weekday, open_time, close_time)
    SELECT
      v_club_id,
      (h->>'weekday')::INTEGER,
      (h->>'open_time')::TIME,
      (h->>'close_time')::TIME
    FROM jsonb_array_elements(p_hours) AS h;
  END IF;

  -- 3. Insert courts
  FOR v_court_record IN SELECT * FROM jsonb_array_elements(p_courts)
  LOOP
    INSERT INTO courts (club_id, name, type, sport, is_active)
    VALUES (
      v_club_id,
      v_court_record->>'name',
      (v_court_record->>'type')::court_type,
      COALESCE(v_court_record->>'sport', 'PADEL'),
      TRUE
    );
  END LOOP;

  -- 4. Insert pricing rules
  INSERT INTO pricing_rules (club_id, weekday, start_time, end_time, price_total, currency)
  SELECT
    v_club_id,
    (r->>'weekday')::INTEGER,
    (r->>'start_time')::TIME,
    (r->>'end_time')::TIME,
    (r->>'price_total')::INTEGER,
    COALESCE(r->>'currency', 'EUR')
  FROM jsonb_array_elements(p_pricing_rules) AS r;

  -- Return the created club info
  RETURN QUERY SELECT v_club_id, v_club_name, v_club_created_at;
END;
$$ LANGUAGE plpgsql;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION onboard_club(UUID, JSONB, TEXT, JSONB, JSONB, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION onboard_club(UUID, JSONB, TEXT, JSONB, JSONB, JSONB) TO service_role;
