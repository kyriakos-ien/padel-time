-- Migration: Manual Bookings for Club Owners
-- Adds support for walk-in/manual bookings created by club owners

-- ============================================================================
-- 1. Add MANUAL to booking_type enum
-- ============================================================================
ALTER TYPE booking_type ADD VALUE IF NOT EXISTS 'MANUAL';

-- ============================================================================
-- 2. Create club_guests table for walk-in customers
-- ============================================================================
CREATE TABLE IF NOT EXISTS club_guests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Unique constraint: one guest per phone per club
    CONSTRAINT unique_guest_per_club UNIQUE (club_id, phone)
);

-- Index for looking up guests by club
CREATE INDEX IF NOT EXISTS idx_club_guests_club_id ON club_guests(club_id);
CREATE INDEX IF NOT EXISTS idx_club_guests_phone ON club_guests(phone);

-- ============================================================================
-- 3. Add guest_id to bookings table (for manual bookings)
-- ============================================================================
ALTER TABLE bookings
ADD COLUMN IF NOT EXISTS guest_id UUID REFERENCES club_guests(id) ON DELETE SET NULL;

-- ============================================================================
-- 4. Make user_id nullable (manual bookings may not have an app user)
-- ============================================================================
ALTER TABLE bookings
ALTER COLUMN user_id DROP NOT NULL;

-- ============================================================================
-- 5. Add check constraint: booking must have either user_id or guest_id
-- ============================================================================
ALTER TABLE bookings
ADD CONSTRAINT booking_has_customer
CHECK (user_id IS NOT NULL OR guest_id IS NOT NULL);

-- ============================================================================
-- 6. Add trigger for updated_at on club_guests
-- ============================================================================
CREATE TRIGGER update_club_guests_updated_at
    BEFORE UPDATE ON club_guests
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- Comments
-- ============================================================================
COMMENT ON TABLE club_guests IS 'Walk-in customers for manual bookings, stored per club';
COMMENT ON COLUMN bookings.guest_id IS 'Reference to club_guests for manual/walk-in bookings';

-- Grant service_role access (table created after initial GRANT ALL)
GRANT ALL ON TABLE club_guests TO service_role;
