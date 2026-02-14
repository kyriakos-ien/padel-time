-- ============================================================================
-- Seed Dummy Data for PadelTime
-- ============================================================================
-- Run this after 001_complete_schema.sql and 002_rls_policies.sql
-- Creates sample clubs, courts, pricing, and time slots for testing

-- ============================================================================
-- DUMMY CLUBS (in Athens, Greece area)
-- ============================================================================

-- First, we need a club owner user. Get an existing user or create one.
-- For testing, we'll use the first user in the database as club owner
DO $$
DECLARE
    owner_id UUID;
BEGIN
    -- Get first user as owner (or create a dummy owner if none exists)
    SELECT id INTO owner_id FROM users WHERE deleted_at IS NULL LIMIT 1;

    IF owner_id IS NULL THEN
        INSERT INTO users (first_name, last_name, email, gender, role)
        VALUES ('Demo', 'Owner', 'owner@padeltime.com', 'MALE', 'CLUB_OWNER')
        RETURNING id INTO owner_id;
    END IF;

    -- Insert clubs
    INSERT INTO clubs (id, owner_user_id, name, address, city, country, timezone, location, is_active)
    VALUES
        -- Athens Padel Club - Glyfada
        (
            'a1111111-1111-1111-1111-111111111111',
            owner_id,
            'Athens Padel Club',
            '25 Poseidonos Avenue, Glyfada',
            'Athens',
            'Greece',
            'Europe/Athens',
            ST_SetSRID(ST_MakePoint(23.7533, 37.8660), 4326)::geography,
            true
        ),
        -- Padel Sport Center - Kifisia
        (
            'a2222222-2222-2222-2222-222222222222',
            owner_id,
            'Padel Sport Center',
            '15 Kifisias Avenue, Kifisia',
            'Athens',
            'Greece',
            'Europe/Athens',
            ST_SetSRID(ST_MakePoint(23.8103, 38.0742), 4326)::geography,
            true
        ),
        -- Mediterranean Padel Club - Vouliagmeni
        (
            'a3333333-3333-3333-3333-333333333333',
            owner_id,
            'Mediterranean Padel',
            '8 Apollonos Street, Vouliagmeni',
            'Athens',
            'Greece',
            'Europe/Athens',
            ST_SetSRID(ST_MakePoint(23.7789, 37.8103), 4326)::geography,
            true
        ),
        -- Piraeus Padel Arena
        (
            'a4444444-4444-4444-4444-444444444444',
            owner_id,
            'Piraeus Padel Arena',
            '42 Akti Miaouli, Piraeus',
            'Piraeus',
            'Greece',
            'Europe/Athens',
            ST_SetSRID(ST_MakePoint(23.6428, 37.9475), 4326)::geography,
            true
        ),
        -- Elite Padel Academy - Marousi
        (
            'a5555555-5555-5555-5555-555555555555',
            owner_id,
            'Elite Padel Academy',
            '100 Kifisias Avenue, Marousi',
            'Athens',
            'Greece',
            'Europe/Athens',
            ST_SetSRID(ST_MakePoint(23.8000, 38.0500), 4326)::geography,
            true
        )
    ON CONFLICT DO NOTHING;
END $$;

-- ============================================================================
-- COURTS (2-4 courts per club)
-- ============================================================================

INSERT INTO courts (id, club_id, name, type, is_active)
VALUES
    -- Athens Padel Club courts
    ('c1111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111', 'Court 1', 'OUTDOOR', true),
    ('c1111111-1111-1111-1111-111111111112', 'a1111111-1111-1111-1111-111111111111', 'Court 2', 'OUTDOOR', true),
    ('c1111111-1111-1111-1111-111111111113', 'a1111111-1111-1111-1111-111111111111', 'Court 3', 'INDOOR', true),

    -- Padel Sport Center courts
    ('c2222222-2222-2222-2222-222222222221', 'a2222222-2222-2222-2222-222222222222', 'Center Court', 'INDOOR', true),
    ('c2222222-2222-2222-2222-222222222222', 'a2222222-2222-2222-2222-222222222222', 'Court A', 'INDOOR', true),
    ('c2222222-2222-2222-2222-222222222223', 'a2222222-2222-2222-2222-222222222222', 'Court B', 'OUTDOOR', true),
    ('c2222222-2222-2222-2222-222222222224', 'a2222222-2222-2222-2222-222222222222', 'Court C', 'OUTDOOR', true),

    -- Mediterranean Padel courts
    ('c3333333-3333-3333-3333-333333333331', 'a3333333-3333-3333-3333-333333333333', 'Sea View Court', 'OUTDOOR', true),
    ('c3333333-3333-3333-3333-333333333332', 'a3333333-3333-3333-3333-333333333333', 'Garden Court', 'OUTDOOR', true),

    -- Piraeus Padel Arena courts
    ('c4444444-4444-4444-4444-444444444441', 'a4444444-4444-4444-4444-444444444444', 'Arena 1', 'INDOOR', true),
    ('c4444444-4444-4444-4444-444444444442', 'a4444444-4444-4444-4444-444444444444', 'Arena 2', 'INDOOR', true),
    ('c4444444-4444-4444-4444-444444444443', 'a4444444-4444-4444-4444-444444444444', 'Arena 3', 'INDOOR', true),

    -- Elite Padel Academy courts
    ('c5555555-5555-5555-5555-555555555551', 'a5555555-5555-5555-5555-555555555555', 'Pro Court 1', 'INDOOR', true),
    ('c5555555-5555-5555-5555-555555555552', 'a5555555-5555-5555-5555-555555555555', 'Pro Court 2', 'INDOOR', true),
    ('c5555555-5555-5555-5555-555555555553', 'a5555555-5555-5555-5555-555555555555', 'Training Court', 'OUTDOOR', true),
    ('c5555555-5555-5555-5555-555555555554', 'a5555555-5555-5555-5555-555555555555', 'Junior Court', 'OUTDOOR', true)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- CLUB OPEN HOURS (7 days a week)
-- ============================================================================

-- Athens Padel Club: 8am - 11pm
INSERT INTO club_open_hours (club_id, weekday, open_time, close_time)
SELECT 'a1111111-1111-1111-1111-111111111111', weekday, '08:00'::TIME, '23:00'::TIME
FROM generate_series(0, 6) AS weekday
ON CONFLICT DO NOTHING;

-- Padel Sport Center: 7am - 10pm
INSERT INTO club_open_hours (club_id, weekday, open_time, close_time)
SELECT 'a2222222-2222-2222-2222-222222222222', weekday, '07:00'::TIME, '22:00'::TIME
FROM generate_series(0, 6) AS weekday
ON CONFLICT DO NOTHING;

-- Mediterranean Padel: 9am - 9pm
INSERT INTO club_open_hours (club_id, weekday, open_time, close_time)
SELECT 'a3333333-3333-3333-3333-333333333333', weekday, '09:00'::TIME, '21:00'::TIME
FROM generate_series(0, 6) AS weekday
ON CONFLICT DO NOTHING;

-- Piraeus Padel Arena: 6am - 11pm
INSERT INTO club_open_hours (club_id, weekday, open_time, close_time)
SELECT 'a4444444-4444-4444-4444-444444444444', weekday, '06:00'::TIME, '23:00'::TIME
FROM generate_series(0, 6) AS weekday
ON CONFLICT DO NOTHING;

-- Elite Padel Academy: 7am - 11pm
INSERT INTO club_open_hours (club_id, weekday, open_time, close_time)
SELECT 'a5555555-5555-5555-5555-555555555555', weekday, '07:00'::TIME, '23:00'::TIME
FROM generate_series(0, 6) AS weekday
ON CONFLICT DO NOTHING;

-- ============================================================================
-- PRICING RULES (different prices for peak/off-peak hours)
-- ============================================================================

-- Athens Padel Club pricing
-- Off-peak (8am-5pm weekdays): €20
INSERT INTO pricing_rules (club_id, weekday, start_time, end_time, price_total, currency)
SELECT 'a1111111-1111-1111-1111-111111111111', weekday, '08:00'::TIME, '17:00'::TIME, 2000, 'EUR'
FROM generate_series(1, 5) AS weekday; -- Mon-Fri

-- Peak (5pm-11pm weekdays): €30
INSERT INTO pricing_rules (club_id, weekday, start_time, end_time, price_total, currency)
SELECT 'a1111111-1111-1111-1111-111111111111', weekday, '17:00'::TIME, '23:00'::TIME, 3000, 'EUR'
FROM generate_series(1, 5) AS weekday;

-- Weekends: €35
INSERT INTO pricing_rules (club_id, weekday, start_time, end_time, price_total, currency)
VALUES
    ('a1111111-1111-1111-1111-111111111111', 0, '08:00'::TIME, '23:00'::TIME, 3500, 'EUR'),
    ('a1111111-1111-1111-1111-111111111111', 6, '08:00'::TIME, '23:00'::TIME, 3500, 'EUR');

-- Padel Sport Center pricing (premium club)
INSERT INTO pricing_rules (club_id, weekday, start_time, end_time, price_total, currency)
SELECT 'a2222222-2222-2222-2222-222222222222', weekday, '07:00'::TIME, '22:00'::TIME, 4000, 'EUR'
FROM generate_series(0, 6) AS weekday;

-- Mediterranean Padel pricing
INSERT INTO pricing_rules (club_id, weekday, start_time, end_time, price_total, currency)
SELECT 'a3333333-3333-3333-3333-333333333333', weekday, '09:00'::TIME, '21:00'::TIME, 2500, 'EUR'
FROM generate_series(0, 6) AS weekday;

-- Piraeus Padel Arena pricing (affordable)
INSERT INTO pricing_rules (club_id, weekday, start_time, end_time, price_total, currency)
SELECT 'a4444444-4444-4444-4444-444444444444', weekday, '06:00'::TIME, '23:00'::TIME, 1800, 'EUR'
FROM generate_series(0, 6) AS weekday;

-- Elite Padel Academy pricing (premium)
INSERT INTO pricing_rules (club_id, weekday, start_time, end_time, price_total, currency)
SELECT 'a5555555-5555-5555-5555-555555555555', weekday, '07:00'::TIME, '23:00'::TIME, 4500, 'EUR'
FROM generate_series(0, 6) AS weekday;

-- ============================================================================
-- COURT SLOTS (generate for next 14 days)
-- ============================================================================

-- Generate slots for all courts for the next 14 days
-- Slots are 90 minutes each, starting from opening hours

DO $$
DECLARE
    court_rec RECORD;
    club_hours RECORD;
    slot_date DATE;
    slot_start TIMESTAMPTZ;
    slot_end TIMESTAMPTZ;
    current_time_slot TIME;
    day_offset INT;
    slot_status slot_status;
    random_val FLOAT;
BEGIN
    -- Loop through each court
    FOR court_rec IN SELECT c.id as court_id, c.club_id FROM courts c WHERE c.is_active = true
    LOOP
        -- Loop through next 14 days
        FOR day_offset IN 0..13
        LOOP
            slot_date := CURRENT_DATE + day_offset;

            -- Get opening hours for this club and day of week
            SELECT open_time, close_time INTO club_hours
            FROM club_open_hours
            WHERE club_id = court_rec.club_id
              AND weekday = EXTRACT(DOW FROM slot_date);

            IF club_hours IS NOT NULL THEN
                -- Generate 90-minute slots throughout the day
                current_time_slot := club_hours.open_time;

                WHILE current_time_slot + INTERVAL '90 minutes' <= club_hours.close_time
                LOOP
                    slot_start := (slot_date + current_time_slot) AT TIME ZONE 'Europe/Athens';
                    slot_end := slot_start + INTERVAL '90 minutes';

                    -- Randomize slot status for variety
                    -- Past slots are always BOOKED
                    -- Future slots have random availability
                    random_val := random();

                    IF slot_start < NOW() THEN
                        slot_status := 'BOOKED';
                    ELSIF random_val < 0.1 THEN
                        slot_status := 'BOOKED'; -- 10% booked
                    ELSIF random_val < 0.15 THEN
                        slot_status := 'HELD'; -- 5% held
                    ELSE
                        slot_status := 'AVAILABLE'; -- 85% available
                    END IF;

                    INSERT INTO court_slots (court_id, start_at, end_at, status)
                    VALUES (court_rec.court_id, slot_start, slot_end, slot_status)
                    ON CONFLICT (court_id, start_at) DO NOTHING;

                    current_time_slot := current_time_slot + INTERVAL '90 minutes';
                END LOOP;
            END IF;
        END LOOP;
    END LOOP;
END $$;

-- ============================================================================
-- SAMPLE PUBLIC EVENTS (a few open games to join)
-- ============================================================================

-- We need a user to create events - use first non-owner user or the owner
DO $$
DECLARE
    creator_id UUID;
    slot_rec RECORD;
    new_booking_id UUID;
    event_count INT := 0;
BEGIN
    -- Get a user to be the event creator
    SELECT id INTO creator_id FROM users WHERE deleted_at IS NULL LIMIT 1;

    IF creator_id IS NULL THEN
        RAISE NOTICE 'No users found, skipping event creation';
        RETURN;
    END IF;

    -- Create a few public events from available slots
    FOR slot_rec IN
        SELECT cs.id as slot_id, cs.court_id, cs.start_at, cs.end_at, c.club_id
        FROM court_slots cs
        JOIN courts c ON cs.court_id = c.id
        WHERE cs.status = 'AVAILABLE'
          AND cs.start_at > NOW() + INTERVAL '2 hours'
          AND cs.start_at < NOW() + INTERVAL '7 days'
        ORDER BY RANDOM()
        LIMIT 8
    LOOP
        -- Create booking for the event
        new_booking_id := uuid_generate_v4();

        INSERT INTO bookings (id, type, user_id, club_id, court_id, slot_id, start_at, end_at, status, price_total, currency)
        VALUES (
            new_booking_id,
            'PUBLIC_EVENT',
            creator_id,
            slot_rec.club_id,
            slot_rec.court_id,
            slot_rec.slot_id,
            slot_rec.start_at,
            slot_rec.end_at,
            'CONFIRMED',
            2500, -- €25
            'EUR'
        );

        -- Create the public event
        INSERT INTO events (booking_id, club_id, court_id, slot_id, creator_user_id, gender_rule, required_level, match_type, join_deadline_at, slots_filled, male_count, female_count, status)
        VALUES (
            new_booking_id,
            slot_rec.club_id,
            slot_rec.court_id,
            slot_rec.slot_id,
            creator_id,
            CASE WHEN random() < 0.5 THEN 'MIXED' ELSE 'SAME_GENDER' END,
            (floor(random() * 5) + 3)::INT, -- Level 3-7
            CASE WHEN random() < 0.7 THEN 'COMPETITIVE' ELSE 'FRIENDLY' END,
            slot_rec.start_at - INTERVAL '2 hours',
            1, -- Creator is first participant
            1, -- Assume creator is male for simplicity
            0,
            'OPEN'
        );

        -- Update slot status
        UPDATE court_slots SET status = 'RESERVED_PUBLIC', event_id = (
            SELECT e.id FROM events e WHERE e.booking_id = new_booking_id
        )
        WHERE id = slot_rec.slot_id;

        -- Add creator as participant
        INSERT INTO event_participants (event_id, user_id, status)
        SELECT e.id, creator_id, 'ACTIVE'
        FROM events e WHERE e.booking_id = new_booking_id;

        event_count := event_count + 1;
    END LOOP;

    RAISE NOTICE 'Created % public events', event_count;
END $$;

-- ============================================================================
-- SUMMARY
-- ============================================================================

SELECT 'Dummy data seeded successfully!' AS status;

-- Show counts
SELECT 'Clubs' AS entity, COUNT(*) AS count FROM clubs WHERE is_active = true
UNION ALL
SELECT 'Courts', COUNT(*) FROM courts WHERE is_active = true
UNION ALL
SELECT 'Open Hours', COUNT(*) FROM club_open_hours
UNION ALL
SELECT 'Pricing Rules', COUNT(*) FROM pricing_rules
UNION ALL
SELECT 'Court Slots', COUNT(*) FROM court_slots
UNION ALL
SELECT 'Available Slots', COUNT(*) FROM court_slots WHERE status = 'AVAILABLE' AND start_at > NOW()
UNION ALL
SELECT 'Public Events', COUNT(*) FROM events WHERE status = 'OPEN';
