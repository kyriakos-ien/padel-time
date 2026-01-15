-- ============================================================================
-- Row Level Security Policies for PadelTime
-- ============================================================================
-- Run this after 001_complete_schema.sql
--
-- IMPORTANT: The service_role key BYPASSES RLS entirely.
-- These policies apply to:
--   1. anon key (unauthenticated users)
--   2. authenticated users via Supabase Auth (if used directly)
--
-- Since your backend uses service_role, these policies won't block backend operations.
-- They provide security if you ever expose Supabase directly to the frontend.

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_auth_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE courts ENABLE ROW LEVEL SECURITY;
ALTER TABLE club_open_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE court_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE pricing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE stripe_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- HELPER FUNCTION: Get current user ID from JWT
-- ============================================================================
-- This extracts the user_id from your custom JWT (not Supabase Auth JWT)
-- Your backend sets 'user_id' in the JWT payload

CREATE OR REPLACE FUNCTION public.current_user_id()
RETURNS UUID AS $$
BEGIN
  -- Try to get user_id from JWT claim (your custom backend JWT)
  RETURN COALESCE(
    (current_setting('request.jwt.claims', true)::json->>'user_id')::uuid,
    (current_setting('request.jwt.claims', true)::json->>'sub')::uuid
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- USERS TABLE POLICIES
-- ============================================================================

-- Allow service role full access (this is automatic, but explicit for clarity)
-- Service role bypasses RLS, so no policy needed

-- Users can read their own profile
CREATE POLICY "users_select_own" ON users
  FOR SELECT
  USING (id = public.current_user_id());

-- Users can read other users' public info (for player discovery, leaderboards)
CREATE POLICY "users_select_public" ON users
  FOR SELECT
  USING (deleted_at IS NULL);

-- Users can update their own profile
CREATE POLICY "users_update_own" ON users
  FOR UPDATE
  USING (id = public.current_user_id())
  WITH CHECK (id = public.current_user_id());

-- Only backend (service role) can insert users - no direct signup from frontend
-- No INSERT policy for regular users

-- ============================================================================
-- USER AUTH IDENTITIES POLICIES
-- ============================================================================

-- Users can only see their own auth identities
CREATE POLICY "auth_identities_select_own" ON user_auth_identities
  FOR SELECT
  USING (user_id = public.current_user_id());

-- No INSERT/UPDATE/DELETE for regular users - managed by backend only

-- ============================================================================
-- CLUBS TABLE POLICIES
-- ============================================================================

-- Anyone can view active clubs
CREATE POLICY "clubs_select_active" ON clubs
  FOR SELECT
  USING (is_active = true);

-- Club owners can update their own clubs
CREATE POLICY "clubs_update_own" ON clubs
  FOR UPDATE
  USING (owner_user_id = public.current_user_id())
  WITH CHECK (owner_user_id = public.current_user_id());

-- ============================================================================
-- COURTS TABLE POLICIES
-- ============================================================================

-- Anyone can view active courts of active clubs
CREATE POLICY "courts_select_active" ON courts
  FOR SELECT
  USING (
    is_active = true
    AND EXISTS (
      SELECT 1 FROM clubs WHERE clubs.id = courts.club_id AND clubs.is_active = true
    )
  );

-- Club owners can manage their courts
CREATE POLICY "courts_manage_own" ON courts
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM clubs
      WHERE clubs.id = courts.club_id
      AND clubs.owner_user_id = public.current_user_id()
    )
  );

-- ============================================================================
-- CLUB OPEN HOURS POLICIES
-- ============================================================================

-- Anyone can view open hours for active clubs
CREATE POLICY "club_hours_select" ON club_open_hours
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM clubs WHERE clubs.id = club_open_hours.club_id AND clubs.is_active = true
    )
  );

-- Club owners can manage their hours
CREATE POLICY "club_hours_manage_own" ON club_open_hours
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM clubs
      WHERE clubs.id = club_open_hours.club_id
      AND clubs.owner_user_id = public.current_user_id()
    )
  );

-- ============================================================================
-- COURT SLOTS POLICIES
-- ============================================================================

-- Anyone can view available slots
CREATE POLICY "slots_select_available" ON court_slots
  FOR SELECT
  USING (true);  -- All slots visible for booking UI

-- Only backend manages slots (service role)

-- ============================================================================
-- PRICING RULES POLICIES
-- ============================================================================

-- Anyone can view pricing
CREATE POLICY "pricing_select" ON pricing_rules
  FOR SELECT
  USING (true);

-- Club owners can manage their pricing
CREATE POLICY "pricing_manage_own" ON pricing_rules
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM clubs
      WHERE clubs.id = pricing_rules.club_id
      AND clubs.owner_user_id = public.current_user_id()
    )
  );

-- ============================================================================
-- BOOKINGS POLICIES
-- ============================================================================

-- Users can view their own bookings
CREATE POLICY "bookings_select_own" ON bookings
  FOR SELECT
  USING (user_id = public.current_user_id());

-- Club owners can view bookings at their clubs
CREATE POLICY "bookings_select_club_owner" ON bookings
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM clubs
      WHERE clubs.id = bookings.club_id
      AND clubs.owner_user_id = public.current_user_id()
    )
  );

-- Users can cancel their own bookings (update status)
CREATE POLICY "bookings_update_own" ON bookings
  FOR UPDATE
  USING (user_id = public.current_user_id())
  WITH CHECK (user_id = public.current_user_id());

-- ============================================================================
-- EVENTS POLICIES
-- ============================================================================

-- Anyone can view open events
CREATE POLICY "events_select_open" ON events
  FOR SELECT
  USING (status IN ('OPEN', 'FULL', 'CONFIRMED'));

-- Event creators can update their events
CREATE POLICY "events_update_creator" ON events
  FOR UPDATE
  USING (creator_user_id = public.current_user_id())
  WITH CHECK (creator_user_id = public.current_user_id());

-- ============================================================================
-- EVENT PARTICIPANTS POLICIES
-- ============================================================================

-- Anyone can see participants of events they can see
CREATE POLICY "participants_select" ON event_participants
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM events
      WHERE events.id = event_participants.event_id
      AND events.status IN ('OPEN', 'FULL', 'CONFIRMED')
    )
  );

-- Users can see their own participation history
CREATE POLICY "participants_select_own" ON event_participants
  FOR SELECT
  USING (user_id = public.current_user_id());

-- Users can cancel their own participation
CREATE POLICY "participants_update_own" ON event_participants
  FOR UPDATE
  USING (user_id = public.current_user_id())
  WITH CHECK (user_id = public.current_user_id());

-- ============================================================================
-- PAYMENTS POLICIES
-- ============================================================================

-- Users can only view their own payments
CREATE POLICY "payments_select_own" ON payments
  FOR SELECT
  USING (user_id = public.current_user_id());

-- No INSERT/UPDATE/DELETE for users - handled by backend/webhooks only

-- ============================================================================
-- STRIPE WEBHOOK EVENTS POLICIES
-- ============================================================================

-- No access for regular users - backend only
-- (No policies = no access when RLS is enabled)

-- ============================================================================
-- PAYOUTS POLICIES
-- ============================================================================

-- Club owners can view their payouts
CREATE POLICY "payouts_select_own" ON payouts
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM clubs
      WHERE clubs.id = payouts.club_id
      AND clubs.owner_user_id = public.current_user_id()
    )
  );

-- ============================================================================
-- MATCH RESULTS POLICIES
-- ============================================================================

-- Participants can view match results for their events
CREATE POLICY "match_results_select_participant" ON match_results
  FOR SELECT
  USING (
    -- User submitted the result
    submitted_by_user_id = public.current_user_id()
    OR
    -- User is a participant in the event
    EXISTS (
      SELECT 1 FROM event_participants
      WHERE event_participants.event_id = match_results.event_id
      AND event_participants.user_id = public.current_user_id()
    )
  );

-- Users can update results they submitted (before confirmation)
CREATE POLICY "match_results_update_own" ON match_results
  FOR UPDATE
  USING (
    submitted_by_user_id = public.current_user_id()
    AND status IN ('DRAFT', 'SUBMITTED')
  )
  WITH CHECK (submitted_by_user_id = public.current_user_id());

-- ============================================================================
-- AUDIT LOGS POLICIES
-- ============================================================================

-- Users can view audit logs for their own actions
CREATE POLICY "audit_logs_select_own" ON audit_logs
  FOR SELECT
  USING (actor_user_id = public.current_user_id());

-- Admins can view all audit logs (check role in users table)
CREATE POLICY "audit_logs_select_admin" ON audit_logs
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = public.current_user_id()
      AND users.role = 'ADMIN'
    )
  );

-- ============================================================================
-- GRANT SERVICE ROLE BYPASS (explicit)
-- ============================================================================
-- The service_role automatically bypasses RLS, but we can also grant
-- explicit permissions if needed for specific operations

-- Ensure service role has full access to all tables
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- ============================================================================
-- COMPLETE!
-- ============================================================================

SELECT 'Row Level Security policies created successfully!' AS status;
