-- ============================================================================
-- DROP ALL - PadelTime Database Cleanup
-- ============================================================================
-- WARNING: This will DELETE all data and schema. Use with caution!
-- Run this in Supabase SQL Editor to completely reset the database.

-- Drop views first (they depend on tables)
DROP VIEW IF EXISTS active_events CASCADE;
DROP VIEW IF EXISTS upcoming_bookings CASCADE;

-- Drop functions
DROP FUNCTION IF EXISTS find_nearby_clubs(DOUBLE PRECISION, DOUBLE PRECISION, INTEGER) CASCADE;
DROP FUNCTION IF EXISTS lock_slot_for_booking(UUID) CASCADE;
DROP FUNCTION IF EXISTS get_user_upcoming_bookings_count(UUID) CASCADE;
DROP FUNCTION IF EXISTS can_user_join_event(UUID, UUID) CASCADE;
DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE;

-- Drop all tables (in dependency order)
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS match_results CASCADE;
DROP TABLE IF EXISTS payouts CASCADE;
DROP TABLE IF EXISTS stripe_webhook_events CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS event_participants CASCADE;
DROP TABLE IF EXISTS events CASCADE;
DROP TABLE IF EXISTS bookings CASCADE;
DROP TABLE IF EXISTS pricing_rules CASCADE;
DROP TABLE IF EXISTS court_slots CASCADE;
DROP TABLE IF EXISTS club_open_hours CASCADE;
DROP TABLE IF EXISTS courts CASCADE;
DROP TABLE IF EXISTS clubs CASCADE;
DROP TABLE IF EXISTS user_auth_identities CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- Drop all custom types/enums
DROP TYPE IF EXISTS payout_status CASCADE;
DROP TYPE IF EXISTS match_result_status CASCADE;
DROP TYPE IF EXISTS participant_status CASCADE;
DROP TYPE IF EXISTS participant_team CASCADE;
DROP TYPE IF EXISTS payment_status CASCADE;
DROP TYPE IF EXISTS gender_rule CASCADE;
DROP TYPE IF EXISTS event_status CASCADE;
DROP TYPE IF EXISTS booking_status CASCADE;
DROP TYPE IF EXISTS booking_type CASCADE;
DROP TYPE IF EXISTS slot_status CASCADE;
DROP TYPE IF EXISTS court_type CASCADE;
DROP TYPE IF EXISTS gender CASCADE;
DROP TYPE IF EXISTS user_role CASCADE;
DROP TYPE IF EXISTS auth_provider CASCADE;
DROP TYPE IF EXISTS match_type CASCADE;

-- Note: Extensions are typically kept (uuid-ossp, postgis, citext)
-- Uncomment below if you want to drop them too:
-- DROP EXTENSION IF EXISTS "citext" CASCADE;
-- DROP EXTENSION IF EXISTS "postgis" CASCADE;
-- DROP EXTENSION IF EXISTS "uuid-ossp" CASCADE;

-- Confirm cleanup
SELECT 'Database cleanup complete!' AS status;
