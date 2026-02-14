-- Migration: Add match_type to events
-- Description: Distinguishes competitive games (affect points) from friendly games

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE match_type AS ENUM ('COMPETITIVE', 'FRIENDLY');

-- ============================================================================
-- ALTER TABLE
-- ============================================================================

-- Add match_type column to events (defaults to COMPETITIVE for existing records)
ALTER TABLE events
ADD COLUMN match_type match_type NOT NULL DEFAULT 'COMPETITIVE';

-- Add comment
COMMENT ON COLUMN events.match_type IS 'Type of match: COMPETITIVE affects player points/rankings, FRIENDLY does not';
