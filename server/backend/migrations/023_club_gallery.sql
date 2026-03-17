-- Migration: Club gallery images
-- Replaces single logo/banner with a multi-image gallery per club.

CREATE TABLE IF NOT EXISTS club_gallery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  position SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_club_gallery_club ON club_gallery(club_id, position);

-- Supabase requires explicit table grants
GRANT ALL PRIVILEGES ON TABLE public.club_gallery TO service_role, authenticated, anon;

-- RLS
ALTER TABLE club_gallery ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all on club_gallery"
  ON club_gallery
  FOR ALL
  USING (true)
  WITH CHECK (true);
