'use strict';

const { createBookingService } = require('../../../backend/src/modules/g4-booking/services/booking.service');
const bookingRepository = require('../../../backend/src/modules/g4-booking/repositories/booking.repository');
const { G4_ERR } = require('../../../backend/src/modules/g4-booking/constants/errorCodes');

function setup(overrides = {}) {
  const calls = [];
  const client = { query: jest.fn(async (sql) => { calls.push(sql); return { rows: [] }; }), release: jest.fn() };
  const pool = { connect: jest.fn().mockResolvedValue(client) };
  const booking = { bookingId: 'b1', bookingRef: 'CB-ABC123', userId: 7, tripId: 10, seatId: 20, status: 'CONFIRMED', createdAt: new Date('2026-11-30T10:00:00Z') };
  const repo = {
    insertBooking: jest.fn().mockResolvedValue(booking),
    findBookingById: jest.fn().mockResolvedValue(booking),
  };
  const holdRepo = { markHoldStatus: jest.fn().mockResolvedValue({}) };
  const holdService = { assertHoldValid: jest.fn().mockResolvedValue({}) };
  const bookingLimitService = { assertWithinLimit: jest.fn().mockResolvedValue(undefined) };
  const service = createBookingService({
    pool, bookingRepository: repo, holdRepository: holdRepo, holdService, bookingLimitService,
    tripGateway: { getTripById: jest.fn().mockResolvedValue({ routeName: 'Campus', departureTime: '2026-12-01T07:30:00Z' }) },
    seatMapGateway: { getSeatsForTrip: jest.fn().mockResolvedValue([{ seatId: 20, seatNumber: 'A1' }]) },
    ...overrides,
  });
  return { service, client, pool, repo, holdRepo, holdService, bookingLimitService, booking, calls };
}
const params = { userId: 7, tripId: 10, seatId: 20, holdId: 'h1' };

describe('M1 booking service', () => {
  test('confirms a booking inside one transaction and enriches API fields', async () => {
    const ctx = setup();
    const result = await ctx.service.confirmBooking(params);
    expect(ctx.holdService.assertHoldValid).toHaveBeenCalledWith({ holdId: 'h1', userId: 7, tripId: 10, seatId: 20 }, ctx.client);
    expect(ctx.bookingLimitService.assertWithinLimit).toHaveBeenCalledWith({ userId: 7, tripId: 10 }, ctx.client);
    expect(ctx.repo.insertBooking).toHaveBeenCalledWith({ tripId: 10, seatId: 20, userId: 7 }, ctx.client);
    expect(ctx.holdRepo.markHoldStatus).toHaveBeenCalledWith('h1', 'CONFIRMED', ctx.client);
    expect(ctx.calls).toEqual(['BEGIN', 'COMMIT']);
    expect(ctx.client.release).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ bookingRef: 'CB-ABC123', routeName: 'Campus', seatNumber: 'A1' });
    expect(result).not.toHaveProperty('userId');
  });

  test('rolls back and preserves the original failure', async () => {
    const failure = Object.assign(new Error('expired'), { code: G4_ERR.HOLD_EXPIRED });
    const ctx = setup({ holdService: { assertHoldValid: jest.fn().mockRejectedValue(failure) } });
    await expect(ctx.service.confirmBooking(params)).rejects.toBe(failure);
    expect(ctx.calls).toEqual(['BEGIN', 'ROLLBACK']);
    expect(ctx.repo.insertBooking).not.toHaveBeenCalled();
    expect(ctx.client.release).toHaveBeenCalledTimes(1);
  });

  test.each([G4_ERR.HOLD_EXPIRED, G4_ERR.HOLD_NOT_FOUND])('rejects %s holds without inserting a booking', async (code) => {
    const failure = Object.assign(new Error(code), { code });
    const ctx = setup({ holdService: { assertHoldValid: jest.fn().mockRejectedValue(failure) } });
    await expect(ctx.service.confirmBooking(params)).rejects.toBe(failure);
    expect(ctx.repo.insertBooking).not.toHaveBeenCalled();
    expect(ctx.calls).toContain('ROLLBACK');
  });

  test('fails closed when the M2 limit function is missing', async () => {
    const ctx = setup({ bookingLimitService: {} });
    await expect(ctx.service.confirmBooking(params)).rejects.toMatchObject({ code: 'G4_INTEGRATION_UNAVAILABLE', status: 503 });
    expect(ctx.calls).toEqual(['BEGIN', 'ROLLBACK']);
    expect(ctx.repo.insertBooking).not.toHaveBeenCalled();
  });

  test('maps the confirmed-seat unique index violation to G4_SEAT_NOT_AVAILABLE', async () => {
    const duplicate = Object.assign(new Error('duplicate'), { code: '23505', constraint: 'uq_confirmed_booking_per_seat' });
    const ctx = setup({ bookingRepository: { insertBooking: jest.fn().mockRejectedValue(duplicate) } });
    await expect(ctx.service.confirmBooking(params)).rejects.toMatchObject({ code: G4_ERR.SEAT_NOT_AVAILABLE });
    expect(ctx.calls).toEqual(['BEGIN', 'ROLLBACK']);
  });

  test('returns a booking only to its owner', async () => {
    const ctx = setup();
    await expect(ctx.service.getBookingById({ userId: 7, bookingId: 'b1' })).resolves.toMatchObject({ bookingRef: 'CB-ABC123' });
    await expect(ctx.service.getBookingById({ userId: 8, bookingId: 'b1' })).rejects.toMatchObject({ code: G4_ERR.BOOKING_NOT_FOUND, status: 404 });
  });

  test('allows exactly one of two concurrent requests for the same seat', async () => {
    const occupied = new Set();
    const repo = {
      insertBooking: jest.fn(async ({ tripId, seatId, userId }) => {
        const key = `${tripId}:${seatId}`;
        if (occupied.has(key)) throw Object.assign(new Error('unique'), { code: '23505', constraint: 'uq_confirmed_booking_per_seat' });
        occupied.add(key);
        return { bookingId: `b-${userId}`, bookingRef: 'CB-ABC123', tripId, seatId, userId, status: 'CONFIRMED' };
      }),
    };
    const clients = [1, 2].map(() => ({ query: jest.fn().mockResolvedValue({}), release: jest.fn() }));
    const pool = { connect: jest.fn().mockImplementation(() => Promise.resolve(clients.shift())) };
    const service = createBookingService({
      pool, bookingRepository: repo, holdRepository: { markHoldStatus: jest.fn() },
      holdService: { assertHoldValid: jest.fn().mockResolvedValue({}) },
      bookingLimitService: { assertWithinLimit: jest.fn().mockResolvedValue(undefined) },
      tripGateway: { getTripById: jest.fn().mockResolvedValue(null) },
      seatMapGateway: { getSeatsForTrip: jest.fn().mockResolvedValue([]) },
    });
    const results = await Promise.allSettled([
      service.confirmBooking(params),
      service.confirmBooking({ ...params, userId: 8, holdId: 'h2' }),
    ]);
    expect(results.filter((entry) => entry.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((entry) => entry.status === 'rejected');
    expect(rejected.reason.code).toBe(G4_ERR.SEAT_NOT_AVAILABLE);
    expect(occupied.size).toBe(1);
  });
});

describe('booking reference repository', () => {
  test('generates a cryptographically random CB- plus six uppercase alphanumeric characters', () => {
    expect(bookingRepository.generateBookingRef()).toMatch(/^CB-[A-Z0-9]{6}$/);
  });

  test('retries a booking reference collision inside a savepoint', async () => {
    let insertCount = 0;
    const refs = [];
    const client = { query: jest.fn(async (sql, values) => {
      if (sql.startsWith('INSERT INTO bookings')) {
        refs.push(values[0]);
        insertCount += 1;
        if (insertCount === 1) throw Object.assign(new Error('reference exists'), { code: '23505', constraint: 'bookings_booking_ref_key' });
        return { rows: [{ booking_id: 'b1', booking_ref: values[0], trip_id: 10, seat_id: 20, user_id: 7, status: 'CONFIRMED' }] };
      }
      return { rows: [] };
    }) };
    const booking = await bookingRepository.insertBooking({ tripId: 10, seatId: 20, userId: 7 }, client);
    expect(booking.bookingRef).toMatch(/^CB-[A-Z0-9]{6}$/);
    expect(refs).toHaveLength(2);
    expect(refs[0]).not.toBe(refs[1]);
    expect(client.query.mock.calls.map(([sql]) => sql)).toContain('ROLLBACK TO SAVEPOINT m1_booking_ref_insert');
  });
});
