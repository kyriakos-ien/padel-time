-- Migration: Atomic bulk replace for pricing rules
-- This function replaces all pricing rules for a club in a single transaction

CREATE OR REPLACE FUNCTION replace_club_pricing_rules(
  p_club_id UUID,
  p_rules JSONB  -- Array of pricing rule objects
)
RETURNS SETOF pricing_rules AS $$
DECLARE
  rule_record JSONB;
  v_court_id UUID;
BEGIN
  -- Validate all court_ids belong to this club before making any changes
  FOR rule_record IN SELECT * FROM jsonb_array_elements(p_rules)
  LOOP
    v_court_id := (rule_record->>'court_id')::UUID;
    IF v_court_id IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1 FROM courts WHERE id = v_court_id AND club_id = p_club_id
      ) THEN
        RAISE EXCEPTION 'Court % does not belong to club %', v_court_id, p_club_id;
      END IF;
    END IF;
  END LOOP;

  -- Delete all existing rules for this club
  DELETE FROM pricing_rules WHERE club_id = p_club_id;

  -- Insert all new rules and return them
  RETURN QUERY
  INSERT INTO pricing_rules (club_id, court_id, weekday, start_time, end_time, price_total, currency)
  SELECT
    p_club_id,
    (rule->>'court_id')::UUID,
    (rule->>'weekday')::INTEGER,
    (rule->>'start_time')::TIME,
    (rule->>'end_time')::TIME,
    (rule->>'price_total')::INTEGER,
    COALESCE(rule->>'currency', 'EUR')
  FROM jsonb_array_elements(p_rules) AS rule
  RETURNING *;
END;
$$ LANGUAGE plpgsql;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION replace_club_pricing_rules(UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION replace_club_pricing_rules(UUID, JSONB) TO service_role;
