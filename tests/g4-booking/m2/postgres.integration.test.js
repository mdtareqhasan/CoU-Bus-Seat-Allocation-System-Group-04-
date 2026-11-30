const fs = require('node:fs');
const path = require('node:path');

const databaseUrl = process.env.G4_TEST_DATABASE_URL;
const allowReset = process.env.G4_ALLOW_TEST_DB_RESET === 'YES';
let enabled = Boolean(databaseUrl);

if (enabled) {
  let parsedUrl;
  try { parsedUrl = new URL(databaseUrl); }
  catch { throw new Error('G4_TEST_DATABASE_URL must be a valid PostgreSQL URL.'); }
  const host = parsedUrl.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  const databaseName = decodeURIComponent(parsedUrl.pathname.replace(/^\/+/, ''));
  if (!['localhost', '127.0.0.1', '::1'].includes(host) || !/_test$/i.test(databaseName)) {
    throw new Error('PostgreSQL integration tests only allow a loopback host and a database name ending in _test.');
  }
  if (!parsedUrl.username || !parsedUrl.password) {
    throw new Error('G4_TEST_DATABASE_URL must include the test database role and password.');
  }
  if (!allowReset) {
    throw new Error('Set G4_ALLOW_TEST_DB_RESET=YES only after confirming this is a disposable test database.');
  }
  // The production pool reads DATABASE_URL. Override it only inside this Jest worker
  // and only after the dedicated local test database checks above pass.
  process.env.DATABASE_URL = databaseUrl;
}

const describePostgres = enabled ? describe : describe.skip;
const pgPool = enabled ? require('../../../backend/src/modules/g4-booking/db/pool') : null;
const bookingRepository = enabled ? require('../../../backend/src/modules/g4-booking/repositories/booking.repository') : null;
const seatHoldRepository = enabled ? require('../../../backend/src/modules/g4-booking/repositories/seatHold.repository') : null;
const { assertWithinLimit } = enabled ? require('../../../backend/src/modules/g4-booking/services/bookingLimit.service') : {};
const { reselectSeat } = enabled ? require('../../../backend/src/modules/g4-booking/services/reselect.service') : {};
const { getTripSeatMap } = enabled ? require('../../../backend/src/modules/g4-booking/services/seatStatus.service') : {};
const { listUpcomingBookings } = enabled ? require('../../../backend/src/modules/g4-booking/services/myBookings.service') : {};
const tripGateway = enabled ? require('../../../backend/src/modules/g4-booking/integration/tripGateway') : null;
const seatMapGateway = enabled ? require('../../../backend/src/modules/g4-booking/integration/seatMapGateway') : null;

const TEST_TRIP_ID = 81001;
const FUTURE_TRIP = {
  tripId: TEST_TRIP_ID,
  routeId: 81,
  routeName: 'PostgreSQL Test Route',
  direction: 'TO_CAMPUS',
  departureTime: '2099-12-01T08:00:00+06:00',
  bookingCloseTime: '2099-12-01T07:00:00+06:00',
  capacity: 10,
};

describePostgres('M2 PostgreSQL integration (dedicated local *_test database)', () => {
  beforeAll(async () => {
    const migrationPath = path.resolve(__dirname, '../../../backend/src/modules/g4-booking/db/migrations/004_g4_bookings_holds.sql');
    const migrationSql = fs.readFileSync(migrationPath, 'utf8');
    await pgPool.query(migrationSql);
    const { rows } = await pgPool.query('SELECT current_database() AS database_name');
    expect(rows[0].database_name).toMatch(/_test$/i);
  });

  beforeEach(async () => {
    await pgPool.query('TRUNCATE TABLE bookings, seat_holds');
  });

  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => { await pgPool.end(); });

  test('serializes concurrent booking-limit attempts on separate PostgreSQL connections', async () => {
    jest.spyOn(tripGateway, 'getTripById').mockResolvedValue(FUTURE_TRIP);
    let readyCount = 0;
    let openGate;
    const gate = new Promise((resolve) => { openGate = resolve; });

    async function bookingAttempt(seatId, reference) {
      const client = await pgPool.connect();
      let inTransaction = false;
      try {
        await client.query('BEGIN');
        inTransaction = true;
        const { rows } = await client.query('SELECT pg_backend_pid() AS pid');
        readyCount += 1;
        if (readyCount === 2) openGate();
        await gate;

        await assertWithinLimit({ userId: 81001, tripId: TEST_TRIP_ID }, client);
        await bookingRepository.insertBooking({
          bookingRef: reference, tripId: TEST_TRIP_ID, seatId, userId: 81001,
        }, client);
        await client.query('COMMIT');
        inTransaction = false;
        return { pid: rows[0].pid, success: true };
      } catch (error) {
        if (inTransaction) await client.query('ROLLBACK');
        return { pid: (await client.query('SELECT pg_backend_pid() AS pid')).rows[0].pid, success: false, code: error.code };
      } finally { client.release(); }
    }

    const outcomes = await Promise.all([
      bookingAttempt(81011, 'CB-M2R0001'),
      bookingAttempt(81012, 'CB-M2R0002'),
    ]);
    expect(new Set(outcomes.map((item) => item.pid)).size).toBe(2);
    expect(outcomes.filter((item) => item.success)).toHaveLength(1);
    expect(outcomes.find((item) => !item.success).code).toBe('G4_BOOKING_LIMIT_REACHED');
    const { rows } = await pgPool.query('SELECT count(*)::int AS count FROM bookings WHERE user_id = $1 AND status = $2', [81001, 'CONFIRMED']);
    expect(rows[0].count).toBe(1);
  });

  test('reselects a held seat in one transaction and returns every contract field', async () => {
    jest.spyOn(tripGateway, 'getTripById').mockResolvedValue(FUTURE_TRIP);
    jest.spyOn(seatMapGateway, 'getSeatsForTrip').mockResolvedValue([
      { seatId: 81021, seatNumber: 'A1', row: 1, col: 1, category: 'GENERAL', status: 'AVAILABLE' },
      { seatId: 81022, seatNumber: 'A2', row: 1, col: 2, category: 'GENERAL', status: 'AVAILABLE' },
    ]);
    const original = await bookingRepository.insertBooking({
      bookingRef: 'CB-M2R0003', tripId: TEST_TRIP_ID, seatId: 81021, userId: 81002,
    });
    const hold = await seatHoldRepository.insertHold({
      tripId: TEST_TRIP_ID, seatId: 81022, userId: 81002,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    });

    const result = await reselectSeat({
      userId: 81002, bookingId: original.bookingId, newSeatId: 81022, newHoldId: hold.holdId,
    });
    expect(result).toEqual(expect.objectContaining({
      bookingId: original.bookingId,
      bookingRef: 'CB-M2R0003',
      status: 'CONFIRMED',
      tripId: TEST_TRIP_ID,
      routeName: FUTURE_TRIP.routeName,
      departureTime: FUTURE_TRIP.departureTime,
      seatId: 81022,
      seatNumber: 'A2',
    }));
    expect(result).toHaveProperty('createdAt');
    expect((await bookingRepository.findBookingById(original.bookingId)).seatId).toBe('81022');
    expect((await seatHoldRepository.findHoldById(hold.holdId)).status).toBe('CONFIRMED');

    const upcoming = await listUpcomingBookings({ userId: 81002 });
    expect(upcoming).toHaveLength(1);
    expect(Object.keys(upcoming[0])).toEqual([
      'bookingId', 'bookingRef', 'status', 'tripId', 'routeName', 'departureTime', 'seatId', 'seatNumber', 'createdAt',
    ]);
  });

  test('rolls back the booking and hold when reselection hits a unique seat conflict', async () => {
    jest.spyOn(tripGateway, 'getTripById').mockResolvedValue(FUTURE_TRIP);
    jest.spyOn(seatMapGateway, 'getSeatsForTrip').mockResolvedValue([
      { seatId: 81031, seatNumber: 'B1', row: 2, col: 1, category: 'GENERAL', status: 'AVAILABLE' },
      { seatId: 81032, seatNumber: 'B2', row: 2, col: 2, category: 'GENERAL', status: 'AVAILABLE' },
    ]);
    const original = await bookingRepository.insertBooking({
      bookingRef: 'CB-M2R0004', tripId: TEST_TRIP_ID, seatId: 81031, userId: 81003,
    });
    await bookingRepository.insertBooking({
      bookingRef: 'CB-M2R0005', tripId: TEST_TRIP_ID, seatId: 81032, userId: 81004,
    });
    const hold = await seatHoldRepository.insertHold({
      tripId: TEST_TRIP_ID, seatId: 81032, userId: 81003,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    });

    await expect(reselectSeat({
      userId: 81003, bookingId: original.bookingId, newSeatId: 81032, newHoldId: hold.holdId,
    })).rejects.toMatchObject({ code: 'G4_SEAT_NOT_AVAILABLE' });
    expect((await bookingRepository.findBookingById(original.bookingId)).seatId).toBe('81031');
    expect((await seatHoldRepository.findHoldById(hold.holdId)).status).toBe('ACTIVE');
  });

  test('rejects an expired hold without changing the original booking', async () => {
    jest.spyOn(tripGateway, 'getTripById').mockResolvedValue(FUTURE_TRIP);
    jest.spyOn(seatMapGateway, 'getSeatsForTrip').mockResolvedValue([
      { seatId: 81051, seatNumber: 'D1', row: 3, col: 1, category: 'GENERAL', status: 'AVAILABLE' },
      { seatId: 81052, seatNumber: 'D2', row: 3, col: 2, category: 'GENERAL', status: 'AVAILABLE' },
    ]);
    const original = await bookingRepository.insertBooking({
      bookingRef: 'CB-M2R0007', tripId: TEST_TRIP_ID, seatId: 81051, userId: 81007,
    });
    const hold = await seatHoldRepository.insertHold({
      tripId: TEST_TRIP_ID, seatId: 81052, userId: 81007,
      expiresAt: new Date('2000-01-01T00:00:00Z'),
    });

    await expect(reselectSeat({
      userId: 81007, bookingId: original.bookingId, newSeatId: 81052, newHoldId: hold.holdId,
    })).rejects.toMatchObject({ code: 'G4_HOLD_EXPIRED' });
    expect((await bookingRepository.findBookingById(original.bookingId)).seatId).toBe('81051');
  });

  test('ignores expired holds and returns current booking, hold and out-of-service states', async () => {
    jest.spyOn(tripGateway, 'getTripById').mockResolvedValue(FUTURE_TRIP);
    jest.spyOn(seatMapGateway, 'getLayoutForTrip').mockResolvedValue({ rows: 1, cols: 5, aisleAfterCol: 2 });
    jest.spyOn(seatMapGateway, 'getSeatsForTrip').mockResolvedValue([
      { seatId: 81041, seatNumber: 'C1', row: 1, col: 1, category: 'GENERAL', status: 'AVAILABLE' },
      { seatId: 81042, seatNumber: 'C2', row: 1, col: 2, category: 'GENERAL', status: 'AVAILABLE' },
      { seatId: 81043, seatNumber: 'C3', row: 1, col: 3, category: 'GENERAL', status: 'AVAILABLE' },
      { seatId: 81044, seatNumber: 'C4', row: 1, col: 4, category: 'GENERAL', status: 'HELD' },
      { seatId: 81045, seatNumber: 'C5', row: 1, col: 5, category: 'GENERAL', status: 'OUT_OF_SERVICE' },
    ]);
    await bookingRepository.insertBooking({
      bookingRef: 'CB-M2R0006', tripId: TEST_TRIP_ID, seatId: 81042, userId: 81005,
    });
    await seatHoldRepository.insertHold({
      tripId: TEST_TRIP_ID, seatId: 81043, userId: 81005,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    });
    await seatHoldRepository.insertHold({
      tripId: TEST_TRIP_ID, seatId: 81044, userId: 81006,
      expiresAt: new Date('2000-01-01T00:00:00Z'),
    });

    const result = await getTripSeatMap({ tripId: TEST_TRIP_ID, userId: 81005 });
    expect(result.seats.map((seat) => seat.status)).toEqual([
      'AVAILABLE', 'BOOKED', 'HELD', 'AVAILABLE', 'OUT_OF_SERVICE',
    ]);
    expect(result.seats[2].heldByMe).toBe(true);
    expect(result.seats[3].heldByMe).toBe(false);
    expect(Object.keys(result.seats[0])).toEqual([
      'seatId', 'seatNumber', 'row', 'col', 'category', 'status', 'heldByMe',
    ]);
  });
});
