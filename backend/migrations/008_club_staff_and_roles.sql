-- Migration: Club Staff and Enhanced Role System
-- Adds support for club staff members and superadmin capabilities

-- ============================================================================
-- 1. Create club_staff table
-- ============================================================================
CREATE TABLE IF NOT EXISTS club_staff (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    invited_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Each user can only be staff at a club once
    CONSTRAINT unique_staff_per_club UNIQUE (club_id, user_id)
);

-- Index for looking up staff by club
CREATE INDEX IF NOT EXISTS idx_club_staff_club_id ON club_staff(club_id);

-- Index for looking up which clubs a user is staff of
CREATE INDEX IF NOT EXISTS idx_club_staff_user_id ON club_staff(user_id);

-- ============================================================================
-- 2. Create function to check club access
-- ============================================================================
CREATE OR REPLACE FUNCTION check_club_access(
    check_user_id UUID,
    check_club_id UUID
)
RETURNS TABLE (
    has_access BOOLEAN,
    is_owner BOOLEAN,
    is_staff BOOLEAN,
    is_admin BOOLEAN
) AS $$
DECLARE
    user_role TEXT;
    owner_id UUID;
    staff_exists BOOLEAN;
BEGIN
    -- Get user role
    SELECT role INTO user_role FROM users WHERE id = check_user_id;

    -- Check if user is superadmin
    IF user_role = 'ADMIN' THEN
        RETURN QUERY SELECT TRUE, FALSE, FALSE, TRUE;
        RETURN;
    END IF;

    -- Get club owner
    SELECT owner_user_id INTO owner_id FROM clubs WHERE id = check_club_id;

    -- Check if user is owner
    IF owner_id = check_user_id THEN
        RETURN QUERY SELECT TRUE, TRUE, FALSE, FALSE;
        RETURN;
    END IF;

    -- Check if user is staff
    SELECT EXISTS(
        SELECT 1 FROM club_staff
        WHERE club_id = check_club_id AND user_id = check_user_id
    ) INTO staff_exists;

    IF staff_exists THEN
        RETURN QUERY SELECT TRUE, FALSE, TRUE, FALSE;
        RETURN;
    END IF;

    -- No access
    RETURN QUERY SELECT FALSE, FALSE, FALSE, FALSE;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION check_club_access IS 'Check if a user has access to a club and their role (owner/staff/admin)';

-- ============================================================================
-- 3. Comments
-- ============================================================================
COMMENT ON TABLE club_staff IS 'Staff members who can manage club bookings and pricing (but not revenue/courts)';
COMMENT ON COLUMN club_staff.invited_by_user_id IS 'The club owner who invited this staff member';

-- ============================================================================
-- 4. Grant service_role access (table created after initial GRANT ALL)
-- ============================================================================
GRANT ALL ON TABLE club_staff TO service_role;
