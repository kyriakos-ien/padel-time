-- Migration: Flexible Slot Durations
-- Replaces the hard-coded 90-minute check with a range allowing 30-180 minute slots

-- Drop the old rigid constraint
ALTER TABLE court_slots DROP CONSTRAINT IF EXISTS check_slot_duration;

-- Add flexible constraint: slots must be between 30 and 180 minutes
ALTER TABLE court_slots
ADD CONSTRAINT check_slot_duration CHECK (
    end_at > start_at
    AND end_at <= start_at + INTERVAL '180 minutes'
    AND end_at >= start_at + INTERVAL '30 minutes'
);
