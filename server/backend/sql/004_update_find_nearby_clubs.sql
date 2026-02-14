-- Migration: Update find_nearby_clubs to return lat/lng instead of location blob
-- Run this against your Supabase database

-- Drop the old function first (it has a different return type)
DROP FUNCTION IF EXISTS find_nearby_clubs(DOUBLE PRECISION, DOUBLE PRECISION, INTEGER);

-- Create updated function that returns lat/lng directly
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

COMMENT ON FUNCTION find_nearby_clubs IS 'Find clubs within radius using PostGIS ST_DWithin, returns lat/lng for map display';
