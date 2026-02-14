-- ============================================================================
-- Disable Row Level Security for Backend Service Role Access
-- ============================================================================
-- Run this after 001_complete_schema.sql
-- This allows the backend (using service role key) to perform all operations
--
-- NOTE: If you later want to add direct Supabase client access from the frontend,
-- you'll need to enable RLS and create proper policies.

-- Disable RLS on all tables
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_auth_identities DISABLE ROW LEVEL SECURITY;
ALTER TABLE clubs DISABLE ROW LEVEL SECURITY;
ALTER TABLE courts DISABLE ROW LEVEL SECURITY;
ALTER TABLE club_open_hours DISABLE ROW LEVEL SECURITY;
ALTER TABLE court_slots DISABLE ROW LEVEL SECURITY;
ALTER TABLE pricing_rules DISABLE ROW LEVEL SECURITY;
ALTER TABLE bookings DISABLE ROW LEVEL SECURITY;
ALTER TABLE events DISABLE ROW LEVEL SECURITY;
ALTER TABLE event_participants DISABLE ROW LEVEL SECURITY;
ALTER TABLE payments DISABLE ROW LEVEL SECURITY;
ALTER TABLE stripe_webhook_events DISABLE ROW LEVEL SECURITY;
ALTER TABLE payouts DISABLE ROW LEVEL SECURITY;
ALTER TABLE match_results DISABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs DISABLE ROW LEVEL SECURITY;

SELECT 'Row Level Security disabled on all tables!' AS status;
