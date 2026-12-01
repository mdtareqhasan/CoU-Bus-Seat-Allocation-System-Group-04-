const defaultTripGateway = require('../integration/tripGateway');
const defaultSeatMapGateway = require('../integration/seatMapGateway');
const defaultHoldRepository = require('../repositories/seatHold.repository');
const defaultBookingRepository = require('../repositories/booking.repository');

const HOLD_DURATION_MS = 5 * 60 * 1000;

function makeError(code, message, status) {
  const error = new Error(message);
  error.code = code;
  if (status) error.status = status;
  return error;
}

function createHoldService({
  holdRepository = defaultHoldRepository,
  bookingRepository = defaultBookingRepository,
  pool,
  tripGateway = defaultTripGateway,
  seatMapGateway = defaultSeatMapGateway,
  now = () => new Date(),
} = {}) {
  async function withTransaction(work) {
    if (typeof bookingRepository.withTransaction === 'function' && !pool) {
      return bookingRepository.withTransaction(work);
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async function createHold({ userId, tripId, seatId }) {
    const trip = await tripGateway.getTripById(tripId);
    const currentTime = now();
    if (!trip) {
      throw makeError('G4_TRIP_NOT_BOOKABLE', 'This trip is not open for booking.');
    }
    if (new Date(trip.bookingCloseTime).getTime() <= currentTime.getTime()) {
      throw makeError('G4_BOOKING_WINDOW_CLOSED', 'The booking window for this trip is closed.');
    }
    const seats = await seatMapGateway.getSeatsForTrip(tripId);
    const seat = (seats || []).find((item) => String(item.seatId) === String(seatId));
    if (!seat || ['BOOKED', 'OUT_OF_SERVICE'].includes(seat.status)) {
      throw makeError('G4_SEAT_NOT_AVAILABLE', 'This seat is not available.');
    }

    await holdRepository.expireOverdueHolds(currentTime);
    const hold = await withTransaction(async (client) => {
      const [bookings, existing] = await Promise.all([
        bookingRepository.findConfirmedBookingsByTrip(tripId, client),
        holdRepository.findActiveHoldBySeat(tripId, seatId, client),
      ]);
      if ((bookings || []).some((booking) => String(booking.seatId) === String(seatId))) {
        throw makeError('G4_SEAT_NOT_AVAILABLE', 'This seat has already been booked.');
      }
      if (existing) {
        if (String(existing.userId) === String(userId)) return existing;
        throw makeError('G4_SEAT_HELD_BY_OTHER', 'Another rider is choosing this seat.');
      }
      return holdRepository.insertHold({
        tripId, seatId, userId, expiresAt: new Date(currentTime.getTime() + HOLD_DURATION_MS),
      }, client);
    });
    return { ...hold, serverTime: currentTime };
  }

  async function releaseHold({ userId, holdId }) {
    const expired = await withTransaction(async (client) => {
      const hold = typeof holdRepository.findHoldByIdForUpdate === 'function'
        ? await holdRepository.findHoldByIdForUpdate(holdId, client)
        : await holdRepository.findHoldById(holdId, client);
      if (!hold) throw makeError('G4_HOLD_NOT_FOUND', 'Seat hold was not found.', 404);
      if (String(hold.userId) !== String(userId)) {
        throw makeError('G4_FORBIDDEN', 'You cannot release another rider’s hold.', 403);
      }
      if (hold.status === 'ACTIVE' && new Date(hold.expiresAt).getTime() <= now().getTime()) {
        await holdRepository.markHoldStatus(holdId, 'EXPIRED', client);
        return true;
      }
      if (hold.status === 'ACTIVE') await holdRepository.markHoldStatus(holdId, 'RELEASED', client);
      return false;
    });
    if (expired) throw makeError('G4_HOLD_EXPIRED', 'This seat hold has expired.');
    return { released: true, holdId };
  }

  async function releaseOverdueHolds() {
    return holdRepository.expireOverdueHolds(now());
  }

  async function assertHoldValid({ holdId, userId, tripId, seatId }, client) {
    const hold = await holdRepository.findHoldById(holdId, client);
    if (!hold) throw makeError('G4_HOLD_NOT_FOUND', 'Seat hold was not found.', 404);
    if (String(hold.userId) !== String(userId)) {
      throw makeError('G4_FORBIDDEN', 'This seat hold belongs to another rider.', 403);
    }
    if (String(hold.tripId) !== String(tripId) || String(hold.seatId) !== String(seatId)) {
      throw makeError('G4_HOLD_NOT_FOUND', 'This seat hold does not match your booking request.', 404);
    }
    if (hold.status !== 'ACTIVE' || new Date(hold.expiresAt).getTime() <= now().getTime()) {
      throw makeError('G4_HOLD_EXPIRED', 'Your seat hold has expired. Please choose the seat again.');
    }
    return hold;
  }

  return { createHold, releaseHold, releaseOverdueHolds, assertHoldValid };
}

const defaultService = createHoldService();
module.exports = { createHoldService, ...defaultService };
