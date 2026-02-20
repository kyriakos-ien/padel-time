-- Track who cancelled a booking and whether admin has acknowledged it
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS cancelled_by TEXT CHECK (cancelled_by IN ('USER', 'ADMIN')),
  ADD COLUMN IF NOT EXISTS admin_dismissed_at TIMESTAMPTZ;

-- Index for efficient dashboard notification queries
CREATE INDEX IF NOT EXISTS idx_bookings_cancellation_alerts
  ON bookings (club_id, cancelled_by, admin_dismissed_at)
  WHERE cancelled_by = 'USER' AND admin_dismissed_at IS NULL;
