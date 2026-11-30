jest.mock('../../../backend/src/modules/g4-booking/integration/tripGateway', () => ({
  getBookableTrips: jest.fn(),
  getTripById: jest.fn(),
}));
jest.mock('../../../backend/src/modules/g4-booking/integration/seatMapGateway', () => ({
  getSeatsForTrip: jest.fn(),
  getLayoutForTrip: jest.fn(),
}));
jest.mock('../../../backend/src/modules/g4-booking/repositories/booking.repository', () => ({
  findConfirmedBookingsByTrip: jest.fn(),
  findActiveBookingsByUser: jest.fn(),
  withTransaction: jest.fn(),
  lockBookingById: jest.fn(),
  updateBookingSeat: jest.fn(),
}));
jest.mock('../../../backend/src/modules/g4-booking/repositories/seatHold.repository', () => ({
  findActiveHoldsByTrip: jest.fn(),
  markHoldStatus: jest.fn(),
}));
jest.mock('../../../backend/src/modules/g4-booking/services/hold.service', () => ({
  assertHoldValid: jest.fn(),
}));

const tripGateway = require('../../../backend/src/modules/g4-booking/integration/tripGateway');
const seatMapGateway = require('../../../backend/src/modules/g4-booking/integration/seatMapGateway');
const bookingRepository = require('../../../backend/src/modules/g4-booking/repositories/booking.repository');
const seatHoldRepository = require('../../../backend/src/modules/g4-booking/repositories/seatHold.repository');
const holdService = require('../../../backend/src/modules/g4-booking/services/hold.service');
const { searchBookableTrips } = require('../../../backend/src/modules/g4-booking/services/tripSearch.service');
const { computeSeatStatus, getTripSeatMap } = require('../../../backend/src/modules/g4-booking/services/seatStatus.service');
const { assertWithinLimit } = require('../../../backend/src/modules/g4-booking/services/bookingLimit.service');
const { listUpcomingBookings } = require('../../../backend/src/modules/g4-booking/services/myBookings.service');
const { reselectSeat } = require('../../../backend/src/modules/g4-booking/services/reselect.service');

const client = { query: jest.fn() };

beforeEach(() => {
  jest.clearAllMocks();
});

describe('M2 trip search', () => {
  test('uses live booking rows, Dhaka calendar dates, and filters closed/invalid trips', async () => {
    const futureClose = '2030-12-01T01:00:00+06:00';
    tripGateway.getBookableTrips.mockResolvedValue([
      { tripId: 10, routeId: 1, routeName: 'Route A', direction: 'TO_CAMPUS', departureTime: '2030-11-30T20:00:00Z', bookingCloseTime: futureClose, capacity: 4, booked: 88 },
      { tripId: 11, routeId: 1, routeName: 'Route A', direction: 'TO_CAMPUS', departureTime: '2030-12-01T08:00:00+06:00', bookingCloseTime: '2020-01-01T00:00:00Z', capacity: 4, booked: 0 },
      { tripId: 12, routeId: 1, routeName: 'Route A', direction: 'TO_CAMPUS', departureTime: '2030-12-01T08:00:00+06:00', bookingCloseTime: '2020-01-01T00:00:00Z', capacity: 4, booked: 0 },
      { tripId: 13, routeId: 1, routeName: '', direction: 'TO_CAMPUS', departureTime: '2030-12-01T08:00:00+06:00', bookingCloseTime: futureClose, capacity: 4 },
    ]);
    bookingRepository.findConfirmedBookingsByTrip.mockImplementation(async (tripId) =>
      tripId === 10 ? [{ seatId: 1, status: 'CONFIRMED' }, { seatId: 1, status: 'BOARDED' }, { seatId: 2, status: 'CANCELLED' }] : [],
    );

    const trips = await searchBookableTrips({ routeId: 1, direction: 'TO_CAMPUS', date: '2030-12-01' });
    expect(tripGateway.getBookableTrips).toHaveBeenCalledWith({ routeId: 1, direction: 'TO_CAMPUS', date: '2030-12-01' });
    expect(trips).toHaveLength(1);
    expect(trips[0]).toMatchObject({ tripId: 10, booked: 1, capacity: 4, remaining: 3, bookingOpen: true });
    expect(trips[0]).not.toHaveProperty('status');
  });

  test('does not return results when live booking lookup fails', async () => {
    tripGateway.getBookableTrips.mockResolvedValue([
      { tripId: 10, routeId: 1, routeName: 'A', direction: 'TO_CAMPUS', departureTime: '2030-12-01T08:00:00+06:00', bookingCloseTime: '2030-12-01T07:00:00+06:00', capacity: 4 },
    ]);
    bookingRepository.findConfirmedBookingsByTrip.mockRejectedValue(new Error('database offline'));
    await expect(searchBookableTrips({ date: '2030-12-01' })).rejects.toThrow('database offline');
  });
});

describe('M2 seat status', () => {
  test('returns the four statuses with out-of-service precedence and heldByMe', () => {
    const seat = (seatId, status) => ({ seatId, seatNumber: 'A' + seatId, row: 1, col: seatId, category: 'GENERAL', status });
    const holds = new Map([['3', { userId: 7 }], ['4', { userId: 9 }]]);
    const common = { bookedSeatIds: new Set(['2', '4']), activeHoldsBySeatId: holds, outOfServiceSeatIds: new Set(['4']), userId: 7 };
    expect(computeSeatStatus(seat(1), common).status).toBe('AVAILABLE');
    expect(computeSeatStatus(seat(2), common).status).toBe('BOOKED');
    expect(computeSeatStatus(seat(3), common)).toMatchObject({ status: 'HELD', heldByMe: true });
    expect(computeSeatStatus(seat(4), common)).toMatchObject({ status: 'OUT_OF_SERVICE', heldByMe: false });
  });

  test('rejects unknown trips, ignores expired holds and does not preserve fixture BOOKED/HELD', async () => {
    tripGateway.getTripById.mockResolvedValue(null);
    await expect(getTripSeatMap({ tripId: 999, userId: 7 })).rejects.toMatchObject({ code: 'G4_TRIP_NOT_BOOKABLE' });

    tripGateway.getTripById.mockResolvedValue({ tripId: 1 });
    seatMapGateway.getSeatsForTrip.mockResolvedValue([
      { seatId: 1, seatNumber: 'A1', row: 1, col: 1, category: 'GENERAL', status: 'BOOKED' },
      { seatId: 2, seatNumber: 'A2', row: 1, col: 2, category: 'GENERAL', status: 'HELD' },
      { seatId: 3, seatNumber: 'A3', row: 1, col: 3, category: 'GENERAL', status: 'OUT_OF_SERVICE' },
    ]);
    seatMapGateway.getLayoutForTrip.mockResolvedValue({ rows: 1, cols: 3 });
    seatHoldRepository.findActiveHoldsByTrip.mockResolvedValue([{ seatId: 2, userId: 7, status: 'ACTIVE', expiresAt: '2000-01-01T00:00:00Z' }]);
    bookingRepository.findConfirmedBookingsByTrip.mockResolvedValue([]);
    const result = await getTripSeatMap({ tripId: 1, userId: 7 });
    expect(result.seats.map((item) => item.status)).toEqual(['AVAILABLE', 'AVAILABLE', 'OUT_OF_SERVICE']);
    expect(result.seats[1].heldByMe).toBe(false);
    expect(Object.keys(result.seats[0])).toEqual(['seatId', 'seatNumber', 'row', 'col', 'category', 'status', 'heldByMe']);
  });

  test('propagates repository failures instead of returning an empty map', async () => {
    tripGateway.getTripById.mockResolvedValue({ tripId: 1 });
    seatMapGateway.getSeatsForTrip.mockResolvedValue([]);
    seatMapGateway.getLayoutForTrip.mockResolvedValue({ rows: 0, cols: 0 });
    seatHoldRepository.findActiveHoldsByTrip.mockRejectedValue(new Error('database offline'));
    await expect(getTripSeatMap({ tripId: 1, userId: 7 })).rejects.toThrow('database offline');
  });
});

describe('M2 booking limit', () => {
  test('locks and counts in the same transaction, using Dhaka calendar days', async () => {
    tripGateway.getTripById.mockResolvedValue({ tripId: 10, direction: 'TO_CAMPUS', departureTime: '2030-11-30T20:00:00Z' });
    bookingRepository.findActiveBookingsByUser.mockResolvedValue([
      { status: 'CONFIRMED', tripId: 11 },
      { status: 'CANCELLED', tripId: 12 },
    ]);
    tripGateway.getTripById.mockImplementation(async (tripId) => ({
      tripId, direction: 'TO_CAMPUS', departureTime: '2030-12-01T08:00:00+06:00',
    }));
    client.query.mockResolvedValue({ rows: [] });

    await expect(assertWithinLimit({ userId: 4, tripId: 10 }, client))
      .rejects.toMatchObject({ code: 'G4_BOOKING_LIMIT_REACHED' });
    expect(client.query).toHaveBeenCalledWith('SELECT pg_advisory_xact_lock(hashtext($1))', ['4:TO_CAMPUS:2030-12-01']);
    expect(bookingRepository.findActiveBookingsByUser).toHaveBeenCalledWith(4, client);
  });

  test('permits another direction and rejects calls outside a transaction', async () => {
    tripGateway.getTripById.mockResolvedValue({ tripId: 10, direction: 'FROM_CAMPUS', departureTime: '2030-12-01T16:00:00+06:00' });
    bookingRepository.findActiveBookingsByUser.mockResolvedValue([
      { status: 'CONFIRMED', tripId: 11 },
    ]);
    tripGateway.getTripById.mockImplementation(async (tripId) => tripId === 11
      ? { tripId, direction: 'TO_CAMPUS', departureTime: '2030-12-01T08:00:00+06:00' }
      : { tripId: 10, direction: 'FROM_CAMPUS', departureTime: '2030-12-01T16:00:00+06:00' });
    await expect(assertWithinLimit({ userId: 4, tripId: 10 }, client)).resolves.toBeUndefined();
    await expect(assertWithinLimit({ userId: 4, tripId: 10 })).rejects.toMatchObject({ code: 'G4_INTERNAL_ERROR' });
  });

  test('permits the same direction on a different Dhaka calendar day', async () => {
    tripGateway.getTripById.mockImplementation(async (tripId) => tripId === 10
      ? { tripId, direction: 'TO_CAMPUS', departureTime: '2030-12-02T08:00:00+06:00' }
      : { tripId, direction: 'TO_CAMPUS', departureTime: '2030-12-01T08:00:00+06:00' });
    bookingRepository.findActiveBookingsByUser.mockResolvedValue([{ status: 'CONFIRMED', tripId: 11 }]);
    await expect(assertWithinLimit({ userId: 4, tripId: 10 }, client)).resolves.toBeUndefined();
  });

  test('serializes concurrent attempts when callers keep the advisory lock through commit', async () => {
    const trip = { tripId: 10, direction: 'TO_CAMPUS', departureTime: '2030-12-01T08:00:00+06:00' };
    tripGateway.getTripById.mockResolvedValue(trip);
    const committed = [];
    bookingRepository.findActiveBookingsByUser.mockImplementation(async () => committed.slice());
    let tail = Promise.resolve();

    function transactionClient() {
      let releaseLock;
      let holdsLock = false;
      return {
        query: jest.fn(async () => {
          if (holdsLock) return { rows: [] };
          const previous = tail;
          let release;
          tail = new Promise((resolve) => { release = resolve; });
          await previous;
          holdsLock = true;
          releaseLock = release;
          return { rows: [] };
        }),
        release: () => releaseLock?.(),
      };
    }

    async function attempt() {
      const tx = transactionClient();
      try {
        await assertWithinLimit({ userId: 4, tripId: 10 }, tx);
        committed.push({ status: 'CONFIRMED', tripId: 10 });
        return 'booked';
      } finally { tx.release(); }
    }

    const outcomes = await Promise.allSettled([attempt(), attempt()]);
    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    expect(outcomes.filter((outcome) => outcome.status === 'rejected')[0].reason.code).toBe('G4_BOOKING_LIMIT_REACHED');
  });
});

describe('M2 upcoming bookings', () => {
  test('returns the full booking shape for confirmed future bookings, sorted by departure', async () => {
    bookingRepository.findActiveBookingsByUser.mockResolvedValue([
      { bookingId: 'b2', bookingRef: 'CB-B', status: 'CONFIRMED', tripId: 2, seatId: 22, createdAt: '2030-01-01T00:00:00Z' },
      { bookingId: 'old', bookingRef: 'CB-O', status: 'CONFIRMED', tripId: 3, seatId: 33, createdAt: '2030-01-01T00:00:00Z' },
      { bookingId: 'cancel', bookingRef: 'CB-C', status: 'CANCELLED', tripId: 1, seatId: 11, createdAt: '2030-01-01T00:00:00Z' },
      { bookingId: 'b1', bookingRef: 'CB-A', status: 'CONFIRMED', tripId: 1, seatId: 11, createdAt: '2030-01-01T00:00:00Z' },
    ]);
    tripGateway.getTripById.mockImplementation(async (tripId) => ({
      tripId, routeName: 'Route ' + tripId,
      departureTime: tripId === 3 ? '2020-01-01T08:00:00+06:00' : tripId === 2 ? '2030-12-02T08:00:00+06:00' : '2030-12-01T08:00:00+06:00',
    }));
    seatMapGateway.getSeatsForTrip.mockImplementation(async (tripId) => [{ seatId: tripId * 11, seatNumber: 'S' + tripId }]);

    const bookings = await listUpcomingBookings({ userId: 7, now: new Date('2030-12-01T00:00:00Z') });
    expect(bookings.map((item) => item.bookingId)).toEqual(['b1', 'b2']);
    expect(bookings[0]).toEqual({
      bookingId: 'b1', bookingRef: 'CB-A', status: 'CONFIRMED', tripId: 1,
      routeName: 'Route 1', departureTime: '2030-12-01T08:00:00+06:00',
      seatId: 11, seatNumber: 'S1', createdAt: '2030-01-01T00:00:00Z',
    });
  });
});

describe('M2 atomic reselection', () => {
  const validBooking = { bookingId: 'booking-1', bookingRef: 'CB-ABC123', userId: 7, status: 'CONFIRMED', tripId: 10, seatId: 1, createdAt: '2030-01-01T00:00:00Z' };

  beforeEach(() => {
    bookingRepository.withTransaction.mockImplementation(async (work) => {
      try { return await work(client); }
      catch (error) { client.rollback?.(error); throw error; }
    });
    bookingRepository.lockBookingById.mockResolvedValue(validBooking);
    bookingRepository.updateBookingSeat.mockResolvedValue({ ...validBooking, seatId: 2 });
    seatHoldRepository.markHoldStatus.mockResolvedValue({ holdId: 'hold-2', status: 'CONFIRMED' });
    holdService.assertHoldValid.mockResolvedValue({ holdId: 'hold-2' });
    tripGateway.getTripById.mockResolvedValue({ tripId: 10, routeName: 'Route A', departureTime: '2030-12-02T08:00:00+06:00', bookingCloseTime: '2030-12-02T07:00:00+06:00' });
    seatMapGateway.getSeatsForTrip.mockResolvedValue([{ seatId: 2, seatNumber: 'A2', status: 'AVAILABLE' }]);
  });

  test('updates booking and hold atomically and returns the full booking object', async () => {
    const booking = await reselectSeat({ userId: 7, bookingId: 'booking-1', newSeatId: 2, newHoldId: 'hold-2' });
    expect(booking).toMatchObject({ bookingId: 'booking-1', tripId: 10, seatId: 2, seatNumber: 'A2', routeName: 'Route A' });
    expect(holdService.assertHoldValid).toHaveBeenCalledWith({ holdId: 'hold-2', userId: 7, tripId: 10, seatId: 2 }, client);
    expect(bookingRepository.updateBookingSeat).toHaveBeenCalledWith('booking-1', 2, client);
    expect(seatHoldRepository.markHoldStatus).toHaveBeenCalledWith('hold-2', 'CONFIRMED', client);
  });

  test('rejects another rider and rolls back without updating booking', async () => {
    bookingRepository.lockBookingById.mockResolvedValue({ ...validBooking, userId: 8 });
    await expect(reselectSeat({ userId: 7, bookingId: 'booking-1', newSeatId: 2, newHoldId: 'hold-2' }))
      .rejects.toMatchObject({ code: 'G4_FORBIDDEN' });
    expect(bookingRepository.updateBookingSeat).not.toHaveBeenCalled();
  });

  test('rejects closed booking windows and invalid holds before changing the booking', async () => {
    tripGateway.getTripById.mockResolvedValue({ tripId: 10, routeName: 'Route A', departureTime: '2030-12-02T08:00:00+06:00', bookingCloseTime: '2000-01-01T00:00:00Z' });
    await expect(reselectSeat({ userId: 7, bookingId: 'booking-1', newSeatId: 2, newHoldId: 'hold-2' }))
      .rejects.toMatchObject({ code: 'G4_BOOKING_WINDOW_CLOSED' });
    expect(bookingRepository.updateBookingSeat).not.toHaveBeenCalled();

    tripGateway.getTripById.mockResolvedValue({ tripId: 10, routeName: 'Route A', departureTime: '2030-12-02T08:00:00+06:00', bookingCloseTime: '2030-12-02T07:00:00+06:00' });
    holdService.assertHoldValid.mockRejectedValue({ code: 'G4_HOLD_EXPIRED' });
    await expect(reselectSeat({ userId: 7, bookingId: 'booking-1', newSeatId: 2, newHoldId: 'hold-2' }))
      .rejects.toMatchObject({ code: 'G4_HOLD_EXPIRED' });
    expect(bookingRepository.updateBookingSeat).not.toHaveBeenCalled();
  });

  test('maps a unique seat conflict and preserves rollback behavior', async () => {
    bookingRepository.updateBookingSeat.mockRejectedValue({ code: '23505' });
    await expect(reselectSeat({ userId: 7, bookingId: 'booking-1', newSeatId: 2, newHoldId: 'hold-2' }))
      .rejects.toMatchObject({ code: 'G4_SEAT_NOT_AVAILABLE' });
    expect(seatHoldRepository.markHoldStatus).not.toHaveBeenCalled();
  });

  test('does not commit the booking-seat update when marking the new hold fails', async () => {
    const persisted = { seatId: 1, holdStatus: 'ACTIVE' };
    bookingRepository.withTransaction.mockImplementation(async (work) => {
      const draft = { ...persisted };
      bookingRepository.lockBookingById.mockResolvedValue({ ...validBooking, seatId: draft.seatId });
      bookingRepository.updateBookingSeat.mockImplementation(async (_id, seatId) => {
        draft.seatId = seatId;
        return { ...validBooking, seatId };
      });
      seatHoldRepository.markHoldStatus.mockRejectedValue(new Error('write failed'));
      try {
        const result = await work(client);
        Object.assign(persisted, draft);
        return result;
      } catch (error) { throw error; }
    });

    await expect(reselectSeat({ userId: 7, bookingId: 'booking-1', newSeatId: 2, newHoldId: 'hold-2' }))
      .rejects.toThrow('write failed');
    expect(persisted).toEqual({ seatId: 1, holdStatus: 'ACTIVE' });
  });
});
