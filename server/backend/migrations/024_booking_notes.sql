-- Migration: Add notes column to bookings table
-- Notes are per-booking, not per-guest

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS notes TEXT;

COMMENT ON COLUMN bookings.notes IS 'Free-text notes for this booking (set by club owner)';
