-- Group 4 booking storage. trip_id and seat_id match the G2/G3 identifiers;
-- foreign keys are added only after those groups' final table names are agreed.
CREATE TABLE IF NOT EXISTS seat_holds (
  hold_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id BIGINT NOT NULL,
  seat_id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'CONFIRMED', 'RELEASED', 'EXPIRED')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_hold_per_seat
  ON seat_holds (trip_id, seat_id) WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_active_holds_trip_expiry
  ON seat_holds (trip_id, expires_at) WHERE status = 'ACTIVE';

CREATE TABLE IF NOT EXISTS bookings (
  booking_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref VARCHAR(12) NOT NULL UNIQUE,
  trip_id BIGINT NOT NULL,
  seat_id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'CONFIRMED'
    CHECK (status IN ('CONFIRMED', 'CANCELLED', 'BOARDED', 'NO_SHOW')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_confirmed_booking_per_seat
  ON bookings (trip_id, seat_id) WHERE status IN ('CONFIRMED', 'BOARDED');
CREATE INDEX IF NOT EXISTS idx_bookings_user_status
  ON bookings (user_id, status);
