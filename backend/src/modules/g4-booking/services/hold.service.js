'use strict';

const holdRepository = require('../repositories/seatHold.repository');
const bookingRepository = require('../repositories/booking.repository');
const tripGateway = require('../integration/tripGateway');
const seatMapGateway = require('../integration/seatMapGateway');
const pool = require('../db/pool');
const { HOLD_DURATION_MINUTES } = require('../config/bookingConfig');
const { SEAT_STATUS, HOLD_STATUS, BOOKING_STATUS } = require('../constants/statuses');
const { G4_ERR } = require('../constants/errorCodes');

function g4Error(code, message, status = 409) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
}
const idMatches = (a, b) => String(a) === String(b);

function createHoldService(deps = {}) {
  const holds = deps.holdRepository || holdRepository;
  const bookings = deps.bookingRepository || bookingRepository;
  const trips = deps.tripGateway || tripGateway;
  const seatsGateway = deps.seatMapGateway || seatMapGateway;
  const dbPool = deps.pool || pool;
  const now = deps.now || (() => new Date());

  async function createHold({ userId, tripId, seatId }) {
    if (userId == null || tripId == null || seatId == null) {
      throw g4Error(G4_ERR.VALIDATION_FAILED, 'User, trip and seat are required.', 400);
    }
    const currentTime = now();
    const trip = await trips.getTripById(tripId);
    if (!trip) throw g4Error(G4_ERR.TRIP_NOT_BOOKABLE, 'Trip was not found or cannot be booked.', 404);
    if (trip.bookingOpen === false || (typeof trip.bookingOpen !== 'boolean' && !trip.bookingCloseTime) ||
        (trip.remaining != null && Number.isFinite(Number(trip.remaining)) && Number(trip.remaining) <= 0) ||
        (trip.capacity != null && trip.booked != null && Number.isFinite(Number(trip.capacity)) &&
          Number.isFinite(Number(trip.booked)) && Number(trip.booked) >= Number(trip.capacity))) {
      throw g4Error(G4_ERR.TRIP_NOT_BOOKABLE, 'Trip is not open for booking.');
    }
    if (trip.bookingCloseTime && new Date(trip.bookingCloseTime).getTime() <= currentTime.getTime()) {
      throw g4Error(G4_ERR.BOOKING_WINDOW_CLOSED, 'The booking window for this trip is closed.');
    }

    const tripSeats = await seatsGateway.getSeatsForTrip(tripId);
    const seat = tripSeats.find((item) => idMatches(item.seatId, seatId));
    if (!seat) throw g4Error(G4_ERR.SEAT_NOT_AVAILABLE, 'Seat does not exist on this trip.', 404);
    if (seat.status === SEAT_STATUS.OUT_OF_SERVICE) throw g4Error(G4_ERR.SEAT_NOT_AVAILABLE, 'Seat is out of service.');
    if (seat.status === SEAT_STATUS.BOOKED) throw g4Error(G4_ERR.SEAT_NOT_AVAILABLE, 'Seat is already booked.');

    await holds.expireOverdueHolds(currentTime);
    const confirmed = await bookings.findConfirmedBookingsByTrip(tripId);
    if (confirmed.some((booking) => idMatches(booking.seatId, seatId) &&
        [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.BOARDED].includes(booking.status))) {
      throw g4Error(G4_ERR.SEAT_NOT_AVAILABLE, 'Seat is already booked.');
    }
    const activeHold = await holds.findActiveHoldBySeat(tripId, seatId);
    if (activeHold) {
      if (!idMatches(activeHold.userId, userId)) throw g4Error(G4_ERR.SEAT_HELD_BY_OTHER, 'Seat is held by another rider.');
      return { holdId: activeHold.holdId, tripId: activeHold.tripId, seatId: activeHold.seatId, expiresAt: activeHold.expiresAt, serverTime: currentTime };
    }
    if (seat.status === SEAT_STATUS.HELD) throw g4Error(G4_ERR.SEAT_HELD_BY_OTHER, 'Seat is currently held.');

    const expiresAt = new Date(currentTime.getTime() + HOLD_DURATION_MINUTES * 60 * 1000);
    try {
      const hold = await holds.insertHold({ tripId, seatId, userId, expiresAt });
      return { holdId: hold.holdId, tripId: hold.tripId, seatId: hold.seatId, expiresAt: hold.expiresAt, serverTime: currentTime };
    } catch (error) {
      if (error.code === '23505' && /active_hold_per_seat/i.test(error.constraint || '')) {
        const winner = await holds.findActiveHoldBySeat(tripId, seatId);
        if (winner && !idMatches(winner.userId, userId)) throw g4Error(G4_ERR.SEAT_HELD_BY_OTHER, 'Seat is held by another rider.');
        if (winner) return { holdId: winner.holdId, tripId: winner.tripId, seatId: winner.seatId, expiresAt: winner.expiresAt, serverTime: currentTime };
        throw g4Error(G4_ERR.SEAT_NOT_AVAILABLE, 'Seat could not be held.');
      }
      throw error;
    }
  }

  async function releaseHold({ userId, holdId }) {
    const client = await dbPool.connect();
    let expired = false;
    try {
      await client.query('BEGIN');
      const find = holds.findHoldByIdForUpdate || holds.findHoldById;
      const hold = await find(holdId, client);
      if (!hold) throw g4Error(G4_ERR.HOLD_NOT_FOUND, 'Hold was not found.', 404);
      if (!idMatches(hold.userId, userId)) throw g4Error(G4_ERR.FORBIDDEN, 'You cannot release another rider’s hold.', 403);
      if (hold.status === HOLD_STATUS.EXPIRED) throw g4Error(G4_ERR.HOLD_EXPIRED, 'This hold has expired.');
      if (hold.status === HOLD_STATUS.ACTIVE && new Date(hold.expiresAt).getTime() <= now().getTime()) {
        await holds.markHoldStatus(holdId, HOLD_STATUS.EXPIRED, client);
        expired = true;
      } else {
        if (hold.status !== HOLD_STATUS.ACTIVE) throw g4Error(G4_ERR.HOLD_NOT_FOUND, 'This hold is no longer active.');
        await holds.markHoldStatus(holdId, HOLD_STATUS.RELEASED, client);
      }
      await client.query('COMMIT');
    } catch (error) {
      try { await client.query('ROLLBACK'); } catch (_rollbackError) { /* Preserve original error. */ }
      throw error;
    } finally {
      client.release();
    }
    if (expired) throw g4Error(G4_ERR.HOLD_EXPIRED, 'This hold has expired.');
    return { released: true, holdId };
  }

  async function releaseOverdueHolds() {
    return holds.expireOverdueHolds(now());
  }

  async function assertHoldValid({ holdId, userId, tripId, seatId }, client) {
    const find = client && holds.findHoldByIdForUpdate ? holds.findHoldByIdForUpdate : holds.findHoldById;
    const hold = await find(holdId, client);
    if (!hold) throw g4Error(G4_ERR.HOLD_NOT_FOUND, 'Hold was not found.', 404);
    if (!idMatches(hold.userId, userId)) throw g4Error(G4_ERR.FORBIDDEN, 'Hold does not belong to the authenticated rider.', 403);
    if (hold.status === HOLD_STATUS.EXPIRED) throw g4Error(G4_ERR.HOLD_EXPIRED, 'This hold has expired.');
    if (!idMatches(hold.tripId, tripId) || !idMatches(hold.seatId, seatId) || hold.status !== HOLD_STATUS.ACTIVE) {
      throw g4Error(G4_ERR.HOLD_NOT_FOUND, 'Hold does not match this booking request.');
    }
    if (new Date(hold.expiresAt).getTime() <= now().getTime()) {
      throw g4Error(G4_ERR.HOLD_EXPIRED, 'This hold has expired.');
    }
    return hold;
  }

  return { createHold, releaseHold, releaseOverdueHolds, assertHoldValid };
}

module.exports = { ...createHoldService(), createHoldService, g4Error };
