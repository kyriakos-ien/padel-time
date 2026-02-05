-- Migration: Add is_player flag to club_guests
-- Separates booking walk-in guests from the club's player database

ALTER TABLE club_guests
ADD COLUMN IF NOT EXISTS is_player BOOLEAN NOT NULL DEFAULT FALSE;

-- Index for filtering players
CREATE INDEX IF NOT EXISTS idx_club_guests_is_player ON club_guests(club_id, is_player);
