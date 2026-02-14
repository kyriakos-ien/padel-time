-- Migration: Add player count, check-in, and reminder tracking to bookings
-- Date: 2026-02-13

-- Add players_count: number of players for this booking (1-4 for padel)
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS players_count INTEGER DEFAULT 4;

-- Add checked_in_at: timestamp when players checked in (null = not checked in)
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ DEFAULT NULL;

-- Add reminder_sent_at: timestamp when reminder was sent (null = not sent)
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMPTZ DEFAULT NULL;

-- Add constraint for players_count (1-4 for padel, could be more for tennis)
ALTER TABLE bookings ADD CONSTRAINT bookings_players_count_check
  CHECK (players_count IS NULL OR (players_count >= 1 AND players_count <= 8));

-- Create index for finding bookings that need reminders
-- (upcoming bookings that haven't had reminder sent)
CREATE INDEX IF NOT EXISTS idx_bookings_reminder_pending
  ON bookings (start_at, reminder_sent_at)
  WHERE reminder_sent_at IS NULL AND status IN ('CONFIRMED', 'PENDING_PAYMENT');

-- Create index for check-in tracking (today's bookings)
CREATE INDEX IF NOT EXISTS idx_bookings_checkin
  ON bookings (start_at, checked_in_at)
  WHERE status = 'CONFIRMED';

COMMENT ON COLUMN bookings.players_count IS 'Number of players for this booking (1-4 for padel, 1-4 for tennis singles/doubles)';
COMMENT ON COLUMN bookings.checked_in_at IS 'Timestamp when players checked in at the club (null = not yet checked in)';
COMMENT ON COLUMN bookings.reminder_sent_at IS 'Timestamp when booking reminder was sent (null = not sent)';
