-- Migration: Add slot_durations to clubs table
-- Description: Stores the supported booking slot durations (60, 90, 120 minutes) for each club

-- Add slot_durations column as an integer array
-- Default to [90] for backwards compatibility (90 minutes was the default)
ALTER TABLE clubs
ADD COLUMN slot_durations INTEGER[] NOT NULL DEFAULT '{90}';

-- Add a check constraint to ensure only valid durations (60, 90, 120)
ALTER TABLE clubs
ADD CONSTRAINT check_valid_slot_durations
CHECK (slot_durations <@ ARRAY[60, 90, 120] AND array_length(slot_durations, 1) > 0);

-- Add comment
COMMENT ON COLUMN clubs.slot_durations IS 'Supported booking slot durations in minutes (60, 90, 120)';

-- Update existing clubs to have default slot_durations if needed
-- (This is redundant due to DEFAULT but included for clarity)
UPDATE clubs SET slot_durations = '{90}' WHERE slot_durations IS NULL;
