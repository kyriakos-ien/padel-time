-- ============================================================================
-- Migration: Add avatar_url column to users table
-- ============================================================================
-- This migration adds a nullable avatar_url column to store profile pictures
-- Run this in Supabase SQL Editor

-- Add avatar_url column (nullable - user can set it later)
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;

COMMENT ON COLUMN users.avatar_url IS 'URL to user profile picture (stored in Supabase Storage)';

SELECT 'avatar_url column added successfully!' AS status;
