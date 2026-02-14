-- Migration: Add additional club details fields for onboarding
-- Description: Adds description, contact info, and social media fields to clubs table

-- Add new columns to clubs table
ALTER TABLE clubs
ADD COLUMN description TEXT,
ADD COLUMN phone TEXT,
ADD COLUMN email TEXT,
ADD COLUMN postal_code TEXT,
ADD COLUMN website TEXT,
ADD COLUMN facebook_url TEXT,
ADD COLUMN instagram_url TEXT;

-- Add comments for documentation
COMMENT ON COLUMN clubs.description IS 'Club description/about text';
COMMENT ON COLUMN clubs.phone IS 'Contact phone number';
COMMENT ON COLUMN clubs.email IS 'Contact email address';
COMMENT ON COLUMN clubs.postal_code IS 'Postal/ZIP code';
COMMENT ON COLUMN clubs.website IS 'Club website URL';
COMMENT ON COLUMN clubs.facebook_url IS 'Facebook page URL';
COMMENT ON COLUMN clubs.instagram_url IS 'Instagram profile URL';

-- Create index for email lookups (if needed for future features)
CREATE INDEX idx_clubs_email ON clubs(email) WHERE email IS NOT NULL;
