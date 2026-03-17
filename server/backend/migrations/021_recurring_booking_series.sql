-- Migration: 021_recurring_booking_series.sql
-- Adds recurring booking series support

-- Create the recurring_booking_series table
CREATE TABLE IF NOT EXISTS recurring_booking_series (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    court_id UUID NOT NULL REFERENCES courts(id) ON DELETE CASCADE,
    label VARCHAR(200) NOT NULL,
    recurrence_pattern JSONB NOT NULL,
    -- recurrence_pattern shape:
    -- {
    --   "frequency": "daily" | "weekly" | "biweekly",
    --   "days_of_week": [0-6],     -- for weekly/biweekly (0=Sunday)
    --   "end_type": "date" | "count" | "never",
    --   "end_date": "YYYY-MM-DD",  -- when end_type = "date"
    --   "count": N                 -- when end_type = "count"
    -- }
    time VARCHAR(5) NOT NULL,  -- HH:MM in club timezone
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes IN (60, 90, 120)),
    start_date DATE NOT NULL,
    customer_name VARCHAR(200) NOT NULL,
    customer_phone VARCHAR(30) NOT NULL,
    notes TEXT,
    players_count INTEGER NOT NULL DEFAULT 4,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add series_id to bookings table
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS series_id UUID REFERENCES recurring_booking_series(id) ON DELETE SET NULL;

-- Index for querying bookings by series
CREATE INDEX IF NOT EXISTS idx_bookings_series_id ON bookings(series_id) WHERE series_id IS NOT NULL;

-- Index for querying series by club
CREATE INDEX IF NOT EXISTS idx_recurring_series_club_id ON recurring_booking_series(club_id);

-- Trigger for updated_at
DROP TRIGGER IF EXISTS set_recurring_booking_series_updated_at ON recurring_booking_series;
CREATE TRIGGER set_recurring_booking_series_updated_at
    BEFORE UPDATE ON recurring_booking_series
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
