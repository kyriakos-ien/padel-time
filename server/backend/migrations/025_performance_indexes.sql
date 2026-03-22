-- Migration: Add missing indexes for booking and slot query performance
-- Addresses slow recurring booking creation and calendar fetching

-- 1. Court slots: overlap detection for recurring booking conflict checks
--    Queries: WHERE court_id = X AND start_at < Y AND end_at > Z
CREATE INDEX IF NOT EXISTS idx_court_slots_court_time_range
    ON court_slots (court_id, start_at, end_at);

-- 2. Court slots: exact match for slot reuse in recurring booking creation
--    Queries: WHERE court_id = X AND start_at = Y AND end_at = Z AND status = 'AVAILABLE'
CREATE INDEX IF NOT EXISTS idx_court_slots_available_exact
    ON court_slots (court_id, start_at, end_at) WHERE status = 'AVAILABLE';

-- 3. Club guests: club-scoped phone lookup (replaces global phone index)
--    Queries: WHERE club_id = X AND phone = Y
CREATE INDEX IF NOT EXISTS idx_club_guests_club_phone
    ON club_guests (club_id, phone);

-- 4. Bookings: club + status + time for filtered calendar queries
--    Queries: WHERE club_id = X AND status IN (...) AND start_at BETWEEN Y AND Z
CREATE INDEX IF NOT EXISTS idx_bookings_club_status_start
    ON bookings (club_id, status, start_at DESC);
