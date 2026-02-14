-- Migration: 016_user_invite_tokens.sql
-- Moves invite tokens from clubs table to users table for simplified onboarding flow
-- Now admins only enter email, and the owner fills in club details during onboarding

-- Add invite-related columns to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS invite_token UUID;
ALTER TABLE users ADD COLUMN IF NOT EXISTS invite_token_expires_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS invited_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS invite_accepted_at TIMESTAMPTZ;

-- Index for fast invite token lookup
CREATE INDEX IF NOT EXISTS idx_users_invite_token ON users(invite_token) WHERE invite_token IS NOT NULL;

-- Comments
COMMENT ON COLUMN users.invite_token IS 'Unique token for club owner to accept invitation and set password';
COMMENT ON COLUMN users.invite_token_expires_at IS 'When the invite token expires (typically 7 days from creation)';
COMMENT ON COLUMN users.invited_at IS 'When the invitation was sent';
COMMENT ON COLUMN users.invite_accepted_at IS 'When the user accepted the invitation and set their password';
