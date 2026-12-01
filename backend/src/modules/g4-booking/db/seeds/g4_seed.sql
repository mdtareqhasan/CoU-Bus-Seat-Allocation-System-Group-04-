-- Optional local fixtures only. Prefixes isolate these from Groups 1–3 schemas.
-- These are not production migrations; replace the gateways with agreed G2/G3 adapters.
CREATE TABLE IF NOT EXISTS g4_seed_routes (route_id BIGINT PRIMARY KEY, route_name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS g4_seed_trips (
  trip_id BIGINT PRIMARY KEY, route_id BIGINT NOT NULL REFERENCES g4_seed_routes(route_id),
  direction TEXT NOT NULL, departure_time TIMESTAMPTZ NOT NULL,
  booking_close_time TIMESTAMPTZ NOT NULL, capacity INTEGER NOT NULL,
  booked INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS g4_seed_seats (
  seat_id BIGINT PRIMARY KEY, seat_number TEXT NOT NULL, row_no INTEGER NOT NULL,
  col_no INTEGER NOT NULL, category TEXT NOT NULL DEFAULT 'GENERAL',
  fixture_status TEXT NOT NULL DEFAULT 'AVAILABLE'
);
INSERT INTO g4_seed_routes VALUES
 (1,'Campus - Kandirpar'), (2,'Campus - Shashongacha'), (3,'Campus - Jangalia')
ON CONFLICT (route_id) DO NOTHING;
INSERT INTO g4_seed_trips VALUES
 (101,1,'TO_CAMPUS','2026-12-01 07:30:00+06','2026-12-01 06:30:00+06',40,31),
 (102,1,'FROM_CAMPUS','2026-12-01 16:30:00+06','2026-12-01 15:30:00+06',40,27),
 (201,2,'TO_CAMPUS','2026-12-01 07:45:00+06','2026-12-01 06:45:00+06',40,30),
 (202,2,'FROM_CAMPUS','2026-12-01 16:45:00+06','2026-12-01 15:45:00+06',40,36),
 (301,3,'TO_CAMPUS','2026-12-01 08:00:00+06','2026-12-01 07:00:00+06',40,22),
 (302,3,'FROM_CAMPUS','2026-12-01 17:00:00+06','2026-12-01 16:00:00+06',40,33)
ON CONFLICT (trip_id) DO NOTHING;
INSERT INTO g4_seed_seats (seat_id, seat_number, row_no, col_no, category, fixture_status)
SELECT 5000 + ((r - 1) * 4) + c.ordinal, chr(64 + r) || c.col_no::text, r, c.col_no,
       'GENERAL', CASE 5000 + ((r - 1) * 4) + c.ordinal
         WHEN 5002 THEN 'BOOKED' WHEN 5003 THEN 'HELD'
         WHEN 5004 THEN 'OUT_OF_SERVICE' ELSE 'AVAILABLE' END
FROM generate_series(1, 10) AS r
CROSS JOIN (VALUES (1,1),(2,2),(3,4),(4,5)) AS c(ordinal, col_no)
ON CONFLICT (seat_id) DO NOTHING;

-- Local demo records make the seat map show BOOKED and HELD states immediately.
INSERT INTO bookings (booking_ref, trip_id, seat_id, user_id, status)
VALUES ('CB-DEMO02', 101, 5002, 1002, 'CONFIRMED')
ON CONFLICT DO NOTHING;
INSERT INTO seat_holds (hold_id, trip_id, seat_id, user_id, status, expires_at)
VALUES ('00000000-0000-4000-8000-000000000003', 101, 5003, 1003, 'ACTIVE', '2099-12-31T23:59:59Z')
ON CONFLICT DO NOTHING;
