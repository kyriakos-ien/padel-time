-- Migration: 009_club_onboarding_invites.sql
-- Adds club onboarding invite flow support

-- Add invite-related columns to clubs table
-- Default setup_completed to TRUE so existing clubs are marked as completed
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS setup_completed BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS invite_token UUID;
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS invite_token_expires_at TIMESTAMPTZ;
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS invited_email VARCHAR(255);
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS invited_at TIMESTAMPTZ;
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS invite_accepted_at TIMESTAMPTZ;

-- Mark all existing clubs as setup completed (they were created before the invite system)
UPDATE clubs SET setup_completed = true WHERE setup_completed = false AND invited_at IS NULL;

-- Index for fast invite token lookup
CREATE INDEX IF NOT EXISTS idx_clubs_invite_token ON clubs(invite_token) WHERE invite_token IS NOT NULL;

-- Index for finding pending invites
CREATE INDEX IF NOT EXISTS idx_clubs_pending_setup ON clubs(setup_completed, invited_at) WHERE setup_completed = false;

-- Comments
COMMENT ON COLUMN clubs.setup_completed IS 'Whether the club owner has completed the onboarding setup wizard';
COMMENT ON COLUMN clubs.invite_token IS 'Unique token for club owner to accept invitation and set password';
COMMENT ON COLUMN clubs.invite_token_expires_at IS 'When the invite token expires (typically 7 days from creation)';
COMMENT ON COLUMN clubs.invited_email IS 'Email address of the invited club owner';
COMMENT ON COLUMN clubs.invited_at IS 'When the invitation was sent';
COMMENT ON COLUMN clubs.invite_accepted_at IS 'When the club owner accepted the invitation and created their account';
