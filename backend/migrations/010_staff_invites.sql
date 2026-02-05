-- Migration: Staff Invites System
-- Creates a token-based invitation system for staff members

-- Staff invites table
CREATE TABLE IF NOT EXISTS staff_invites (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    invited_email VARCHAR(255) NOT NULL,
    invite_token UUID NOT NULL DEFAULT gen_random_uuid(),
    invite_token_expires_at TIMESTAMPTZ NOT NULL,
    invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    invited_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    accepted_at TIMESTAMPTZ,
    accepted_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_staff_invites_token ON staff_invites(invite_token);
CREATE INDEX idx_staff_invites_club ON staff_invites(club_id);
CREATE INDEX idx_staff_invites_email ON staff_invites(invited_email);
CREATE INDEX idx_staff_invites_pending ON staff_invites(club_id)
    WHERE accepted_at IS NULL;

-- Partial unique constraint: one pending invite per email per club
CREATE UNIQUE INDEX idx_unique_pending_staff_invite
    ON staff_invites(club_id, LOWER(invited_email))
    WHERE accepted_at IS NULL;

-- Comments
COMMENT ON TABLE staff_invites IS 'Token-based staff invitations for clubs';
COMMENT ON COLUMN staff_invites.invite_token IS 'UUID token used in invite URL';
COMMENT ON COLUMN staff_invites.invite_token_expires_at IS 'When the invite link expires (typically 7 days)';
COMMENT ON COLUMN staff_invites.accepted_at IS 'When the invite was accepted, NULL if pending';
COMMENT ON COLUMN staff_invites.accepted_by_user_id IS 'User ID who accepted (may differ from invited_email if existing user)';

-- Grant service_role access (table created after initial GRANT ALL)
GRANT ALL ON TABLE staff_invites TO service_role;
