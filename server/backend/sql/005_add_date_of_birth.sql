-- ============================================================================
-- Migration: Add date_of_birth column to users table
-- ============================================================================
-- This migration adds a nullable date_of_birth column to the users table
-- Run this in Supabase SQL Editor

-- Add date_of_birth column (nullable - user can set it later)
ALTER TABLE users ADD COLUMN IF NOT EXISTS date_of_birth DATE;

-- Add index for potential age-based queries
CREATE INDEX IF NOT EXISTS idx_users_date_of_birth ON users(date_of_birth) WHERE date_of_birth IS NOT NULL;

COMMENT ON COLUMN users.date_of_birth IS 'User date of birth (nullable, can be set later in settings)';

SELECT 'date_of_birth column added successfully!' AS status;
