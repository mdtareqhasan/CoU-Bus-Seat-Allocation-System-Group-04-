-- Requires upstream production tables trips(trip_id), seats(seat_id), users(user_id).
-- g4_seed_* fixtures are deliberately not referenced by this production migration.
CREATE TABLE seat_holds (
  hold_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id BIGINT NOT NULL REFERENCES trips(trip_id),
  seat_id BIGINT NOT NULL REFERENCES seats(seat_id),
  user_id BIGINT NOT NULL REFERENCES users(user_id),
  status VARCHAR(12) NOT NULL DEFAULT 'ACTIVE',
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_active_hold_per_seat ON seat_holds (trip_id, seat_id) WHERE status = 'ACTIVE';

CREATE TABLE bookings (
  booking_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref VARCHAR(12) UNIQUE NOT NULL,
  trip_id BIGINT NOT NULL REFERENCES trips(trip_id),
  seat_id BIGINT NOT NULL REFERENCES seats(seat_id),
  user_id BIGINT NOT NULL REFERENCES users(user_id),
  status VARCHAR(12) NOT NULL DEFAULT 'CONFIRMED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_confirmed_booking_per_seat ON bookings (trip_id, seat_id) WHERE status IN ('CONFIRMED', 'BOARDED');
CREATE INDEX idx_bookings_user_status ON bookings (user_id, status);
