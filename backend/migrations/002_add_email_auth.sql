-- Migration: Add Email Authentication Support
-- This migration adds support for email/password authentication

-- Add EMAIL to auth_provider enum
ALTER TYPE auth_provider ADD VALUE IF NOT EXISTS 'EMAIL';

-- Add password_hash column to users table (nullable since existing users don't have passwords)
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;

-- Make phone_number nullable for email-only signups
ALTER TABLE users ALTER COLUMN phone_number DROP NOT NULL;
ALTER TABLE users ALTER COLUMN phone_verified_at DROP NOT NULL;

-- Add index for email lookups during login
CREATE INDEX IF NOT EXISTS idx_users_email_auth ON users(email) WHERE email IS NOT NULL AND deleted_at IS NULL;

-- Add comment
COMMENT ON COLUMN users.password_hash IS 'Bcrypt hashed password for email authentication';
