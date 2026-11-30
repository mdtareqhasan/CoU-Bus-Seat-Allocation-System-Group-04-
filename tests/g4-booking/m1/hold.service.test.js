'use strict';

const { createHoldService } = require('../../../backend/src/modules/g4-booking/services/hold.service');
const { SEAT_STATUS, HOLD_STATUS } = require('../../../backend/src/modules/g4-booking/constants/statuses');
const { G4_ERR } = require('../../../backend/src/modules/g4-booking/constants/errorCodes');

const fixedNow = new Date('2026-11-30T10:00:00.000Z');
function setup({ trip, seat, hold, bookings = [] } = {}) {
  const holdRepository = {
    expireOverdueHolds: jest.fn().mockResolvedValue(2),
    findActiveHoldBySeat: jest.fn().mockResolvedValue(hold || null),
    insertHold: jest.fn(async (input) => ({ holdId: 'new-hold', ...input, userId: 7, status: HOLD_STATUS.ACTIVE })),
    findHoldById: jest.fn().mockResolvedValue(hold || null),
    findHoldByIdForUpdate: jest.fn().mockResolvedValue(hold || null),
    markHoldStatus: jest.fn().mockResolvedValue({}),
  };
  const bookingRepository = { findConfirmedBookingsByTrip: jest.fn().mockResolvedValue(bookings) };
  const client = { query: jest.fn().mockResolvedValue({}), release: jest.fn() };
  const pool = { connect: jest.fn().mockResolvedValue(client) };
  const service = createHoldService({
    holdRepository, bookingRepository, pool, now: () => fixedNow,
    tripGateway: { getTripById: jest.fn().mockResolvedValue(trip === undefined ? { tripId: 10, bookingOpen: true, bookingCloseTime: '2026-12-01T00:00:00Z' } : trip) },
    seatMapGateway: { getSeatsForTrip: jest.fn().mockResolvedValue(seat === undefined ? [{ seatId: 20, status: SEAT_STATUS.AVAILABLE }] : seat ? [seat] : []) },
  });
  return { service, holdRepository, bookingRepository, client, pool };
}

describe('M1 hold service', () => {
  test('creates a hold that expires in five minutes and sweeps old holds first', async () => {
    const { service, holdRepository } = setup();
    const result = await service.createHold({ userId: 7, tripId: 10, seatId: 20 });
    expect(result).toMatchObject({ holdId: 'new-hold', tripId: 10, seatId: 20, serverTime: fixedNow });
    expect(result.expiresAt).toEqual(new Date(fixedNow.getTime() + 5 * 60_000));
    expect(holdRepository.expireOverdueHolds).toHaveBeenCalledWith(fixedNow);
  });

  test.each([
    ['missing trip', { trip: null }, G4_ERR.TRIP_NOT_BOOKABLE],
    ['closed booking window', { trip: { tripId: 10, bookingOpen: true, bookingCloseTime: '2026-11-30T09:59:59Z' } }, G4_ERR.BOOKING_WINDOW_CLOSED],
    ['nonexistent seat', { seat: null }, G4_ERR.SEAT_NOT_AVAILABLE],
    ['booked seat', { seat: { seatId: 20, status: SEAT_STATUS.BOOKED } }, G4_ERR.SEAT_NOT_AVAILABLE],
    ['out-of-service seat', { seat: { seatId: 20, status: SEAT_STATUS.OUT_OF_SERVICE } }, G4_ERR.SEAT_NOT_AVAILABLE],
    ['seat with confirmed booking', { bookings: [{ seatId: 20, status: 'CONFIRMED' }] }, G4_ERR.SEAT_NOT_AVAILABLE],
  ])('rejects %s', async (_name, overrides, code) => {
    const { service } = setup(overrides);
    await expect(service.createHold({ userId: 7, tripId: 10, seatId: 20 })).rejects.toMatchObject({ code });
  });

  test('rejects a seat held by another user and returns an existing own hold', async () => {
    const other = setup({ hold: { holdId: 'h1', tripId: 10, seatId: 20, userId: 9, expiresAt: new Date('2026-11-30T10:03:00Z') } });
    await expect(other.service.createHold({ userId: 7, tripId: 10, seatId: 20 })).rejects.toMatchObject({ code: G4_ERR.SEAT_HELD_BY_OTHER });
    const mine = setup({ hold: { holdId: 'h2', tripId: 10, seatId: 20, userId: 7, expiresAt: new Date('2026-11-30T10:03:00Z') } });
    await expect(mine.service.createHold({ userId: 7, tripId: 10, seatId: 20 })).resolves.toMatchObject({ holdId: 'h2' });
  });

  test('expires overdue holds using repository sweep result', async () => {
    const { service, holdRepository } = setup();
    await expect(service.releaseOverdueHolds()).resolves.toBe(2);
    expect(holdRepository.expireOverdueHolds).toHaveBeenCalledWith(fixedNow);
  });

  test('does not allow another user to release a hold', async () => {
    const hold = { holdId: 'h1', userId: 9, status: HOLD_STATUS.ACTIVE, expiresAt: new Date('2026-11-30T10:03:00Z') };
    const { service, holdRepository, client } = setup({ hold });
    await expect(service.releaseHold({ userId: 7, holdId: 'h1' })).rejects.toMatchObject({ code: G4_ERR.FORBIDDEN });
    expect(holdRepository.markHoldStatus).not.toHaveBeenCalled();
    expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
  });

  test('releases an owned active hold in a transaction', async () => {
    const hold = { holdId: 'h1', userId: 7, status: HOLD_STATUS.ACTIVE, expiresAt: new Date('2026-11-30T10:03:00Z') };
    const { service, holdRepository, client } = setup({ hold });
    await expect(service.releaseHold({ userId: 7, holdId: 'h1' })).resolves.toEqual({ released: true, holdId: 'h1' });
    expect(holdRepository.markHoldStatus).toHaveBeenCalledWith('h1', HOLD_STATUS.RELEASED, client);
    expect(client.query).toHaveBeenLastCalledWith('COMMIT');
  });

  test('marks an expired hold expired before returning HOLD_EXPIRED', async () => {
    const hold = { holdId: 'h1', userId: 7, status: HOLD_STATUS.ACTIVE, expiresAt: new Date('2026-11-30T09:59:00Z') };
    const { service, holdRepository } = setup({ hold });
    await expect(service.releaseHold({ userId: 7, holdId: 'h1' })).rejects.toMatchObject({ code: G4_ERR.HOLD_EXPIRED });
    expect(holdRepository.markHoldStatus).toHaveBeenCalledWith('h1', HOLD_STATUS.EXPIRED, expect.anything());
  });

  test('validates hold ownership, trip, seat, status, and expiration', async () => {
    const valid = { holdId: 'h1', userId: 7, tripId: 10, seatId: 20, status: HOLD_STATUS.ACTIVE, expiresAt: new Date('2026-11-30T10:01:00Z') };
    const { service } = setup({ hold: valid });
    await expect(service.assertHoldValid({ holdId: 'h1', userId: 7, tripId: 10, seatId: 20 })).resolves.toBeDefined();
    await expect(service.assertHoldValid({ holdId: 'h1', userId: 8, tripId: 10, seatId: 20 })).rejects.toMatchObject({ code: G4_ERR.FORBIDDEN });
    await expect(service.assertHoldValid({ holdId: 'h1', userId: 7, tripId: 11, seatId: 20 })).rejects.toMatchObject({ code: G4_ERR.HOLD_NOT_FOUND });
  });
});
