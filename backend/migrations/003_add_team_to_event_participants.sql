-- Migration: Add team assignment to event_participants
-- Description: Allows participants to be assigned to TEAM1 or TEAM2

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE participant_team AS ENUM ('TEAM1', 'TEAM2');

-- ============================================================================
-- ALTER TABLE
-- ============================================================================

-- Add team column to event_participants (nullable to allow existing records)
ALTER TABLE event_participants
ADD COLUMN team participant_team;

-- Add index for team lookups
CREATE INDEX idx_event_participants_event_team ON event_participants(event_id, team);

-- Add comment
COMMENT ON COLUMN event_participants.team IS 'Team assignment for the participant (TEAM1 or TEAM2). Nullable for flexibility.';
