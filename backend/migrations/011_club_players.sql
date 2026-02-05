-- Migration: Club Players Database
-- Extends club_guests with player attributes and allows guest participation in events

-- ============================================================================
-- 1. Add player fields to club_guests
-- ============================================================================
ALTER TABLE club_guests
ADD COLUMN IF NOT EXISTS level INT CHECK (level >= 1 AND level <= 10),
ADD COLUMN IF NOT EXISTS gender TEXT CHECK (gender IN ('MALE', 'FEMALE')),
ADD COLUMN IF NOT EXISTS linked_user_id UUID REFERENCES users(id) ON DELETE SET NULL;

-- Search index for player lookup
CREATE INDEX IF NOT EXISTS idx_club_guests_search ON club_guests(club_id, name);
CREATE INDEX IF NOT EXISTS idx_club_guests_linked_user ON club_guests(linked_user_id) WHERE linked_user_id IS NOT NULL;

-- ============================================================================
-- 2. Add guest_id to event_participants
-- ============================================================================
ALTER TABLE event_participants
ADD COLUMN IF NOT EXISTS guest_id UUID REFERENCES club_guests(id) ON DELETE SET NULL;

-- Make user_id nullable (guest participants won't have a user_id)
ALTER TABLE event_participants
ALTER COLUMN user_id DROP NOT NULL;

-- ============================================================================
-- 3. Replace unique constraint with partial unique indexes
-- ============================================================================
-- Drop the existing unique constraint on (event_id, user_id)
ALTER TABLE event_participants
DROP CONSTRAINT IF EXISTS event_participants_event_id_user_id_key;

-- Partial unique index: one user per event (when user_id is set)
CREATE UNIQUE INDEX IF NOT EXISTS idx_event_participants_unique_user
ON event_participants(event_id, user_id)
WHERE user_id IS NOT NULL;

-- Partial unique index: one guest per event (when guest_id is set)
CREATE UNIQUE INDEX IF NOT EXISTS idx_event_participants_unique_guest
ON event_participants(event_id, guest_id)
WHERE guest_id IS NOT NULL;

-- ============================================================================
-- 4. Check constraint: must have either user_id or guest_id
-- ============================================================================
ALTER TABLE event_participants
ADD CONSTRAINT participant_has_identity
CHECK (user_id IS NOT NULL OR guest_id IS NOT NULL);

-- ============================================================================
-- Comments
-- ============================================================================
COMMENT ON COLUMN club_guests.level IS 'Player skill level 1-10, used for event matching';
COMMENT ON COLUMN club_guests.gender IS 'Player gender (MALE/FEMALE), used for event gender rules';
COMMENT ON COLUMN club_guests.linked_user_id IS 'Optional link to an app user account';
COMMENT ON COLUMN event_participants.guest_id IS 'Club guest participating in event (alternative to user_id)';
