'use strict';

const pool = require('../db/pool');
const bookingRepository = require('../repositories/booking.repository');
const holdService = require('./hold.service');
const tripGateway = require('../integration/tripGateway');
const seatMapGateway = require('../integration/seatMapGateway');
const { G4_ERR } = require('../constants/errorCodes');
const { HOLD_STATUS } = require('../constants/statuses');

function g4Error(code, message, status = 409) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
}
const sameId = (a, b) => String(a) === String(b);

function createBookingService(deps = {}) {
  const dbPool = deps.pool || pool;
  const bookings = deps.bookingRepository || bookingRepository;
  const holdsService = deps.holdService || holdService;
  const trips = deps.tripGateway || tripGateway;
  const seatsGateway = deps.seatMapGateway || seatMapGateway;

  function getBookingLimitService() {
    if (deps.bookingLimitService) return deps.bookingLimitService;
    try { return require('./bookingLimit.service'); } catch (error) {
      const integrationError = g4Error('G4_INTEGRATION_UNAVAILABLE', 'Booking limit service is not available.', 503);
      integrationError.cause = error;
      throw integrationError;
    }
  }

  async function confirmBooking({ userId, tripId, seatId, holdId }) {
    if ([userId, tripId, seatId, holdId].some((value) => value == null)) {
      throw g4Error(G4_ERR.VALIDATION_FAILED, 'User, trip, seat and hold are required.', 400);
    }
    const client = await dbPool.connect();
    try {
      await client.query('BEGIN');
      await holdsService.assertHoldValid({ holdId, userId, tripId, seatId }, client);
      const limitService = getBookingLimitService();
      if (!limitService || typeof limitService.assertWithinLimit !== 'function') {
        throw g4Error('G4_INTEGRATION_UNAVAILABLE', 'M2 booking-limit service must be integrated before bookings can be confirmed.', 503);
      }
      await limitService.assertWithinLimit({ userId, tripId }, client);
      let booking;
      try {
        booking = await bookings.insertBooking({ tripId, seatId, userId }, client);
      } catch (error) {
        if (error.code === '23505' && /confirmed_booking_per_seat/i.test(error.constraint || '')) {
          throw g4Error(G4_ERR.SEAT_NOT_AVAILABLE, 'Seat has already been booked.', 409);
        }
        throw error;
      }
      await (deps.holdRepository || require('../repositories/seatHold.repository')).markHoldStatus(holdId, HOLD_STATUS.CONFIRMED, client);
      await client.query('COMMIT');
      return enrichBooking(booking);
    } catch (error) {
      try { await client.query('ROLLBACK'); } catch (_rollbackError) { /* Preserve the original failure. */ }
      throw error;
    } finally {
      client.release();
    }
  }

  async function enrichBooking(booking) {
    const result = { ...booking };
    delete result.userId;
    try {
      const trip = await trips.getTripById(booking.tripId);
      if (trip) {
        result.routeName = trip.routeName;
        result.departureTime = trip.departureTime;
      }
      const tripSeats = await seatsGateway.getSeatsForTrip(booking.tripId);
      const seat = tripSeats.find((entry) => sameId(entry.seatId, booking.seatId));
      if (seat) result.seatNumber = seat.seatNumber;
    } catch (_gatewayError) {
      // Adapters may not yet expose display fields; core booking data remains available.
    }
    return result;
  }

  async function getBookingById({ userId, bookingId }) {
    const booking = await bookings.findBookingById(bookingId);
    if (!booking || !sameId(booking.userId, userId)) {
      throw g4Error(G4_ERR.BOOKING_NOT_FOUND, 'Booking was not found.', 404);
    }
    return enrichBooking(booking);
  }

  return { confirmBooking, getBookingById };
}

module.exports = { ...createBookingService(), createBookingService, g4Error };
