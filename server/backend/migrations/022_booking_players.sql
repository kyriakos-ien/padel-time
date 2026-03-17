-- Migration: booking_players table for roster management
-- Tracks which players are assigned to each seat in a manual booking

CREATE TYPE booking_player_status AS ENUM ('filled', 'reserved');

CREATE TABLE booking_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  guest_id UUID REFERENCES club_guests(id) ON DELETE SET NULL,
  seat_number SMALLINT NOT NULL,
  status booking_player_status NOT NULL DEFAULT 'reserved',
  reserved_by UUID REFERENCES club_guests(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(booking_id, seat_number)
);

CREATE INDEX idx_booking_players_booking ON booking_players(booking_id);

-- Grant service_role access (table created after initial GRANT ALL)
GRANT ALL ON TABLE booking_players TO service_role;
