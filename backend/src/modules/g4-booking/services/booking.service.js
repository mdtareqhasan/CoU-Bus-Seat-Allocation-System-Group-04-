const defaultPool = require('../db/pool');
const defaultTripGateway = require('../integration/tripGateway');
const defaultSeatMapGateway = require('../integration/seatMapGateway');
const defaultBookingRepository = require('../repositories/booking.repository');
const defaultSeatHoldRepository = require('../repositories/seatHold.repository');
const defaultHoldService = require('./hold.service');
const defaultBookingLimitService = require('./bookingLimit.service');

function makeError(code, message, status) {
  const error = new Error(message);
  error.code = code;
  if (status) error.status = status;
  return error;
}

function createBookingService({
  pool = defaultPool,
  bookingRepository = defaultBookingRepository,
  holdRepository = defaultSeatHoldRepository,
  holdService = defaultHoldService,
  bookingLimitService = defaultBookingLimitService,
  tripGateway = defaultTripGateway,
  seatMapGateway = defaultSeatMapGateway,
} = {}) {
  async function withTransaction(work) {
    if (typeof bookingRepository.withTransaction === 'function' && pool === defaultPool) {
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

  async function addTripAndSeatDetails(booking) {
    if (!booking) return null;
    const [trip, seats] = await Promise.all([
      tripGateway.getTripById(booking.tripId),
      seatMapGateway.getSeatsForTrip(booking.tripId),
    ]);
    const seat = (seats || []).find((item) => String(item.seatId) === String(booking.seatId));
    const { userId: _userId, ...publicBooking } = booking;
    return {
      ...publicBooking,
      routeName: trip?.routeName,
      departureTime: trip?.departureTime,
      seatNumber: seat?.seatNumber,
    };
  }

  async function confirmBooking({ userId, tripId, seatId, holdId }) {
    let booking;
    try {
      booking = await withTransaction(async (client) => {
        await holdService.assertHoldValid({ holdId, userId, tripId, seatId }, client);
        if (typeof bookingLimitService.assertWithinLimit !== 'function') {
          throw makeError('G4_INTEGRATION_UNAVAILABLE', 'Booking limit checks are not available.', 503);
        }
        await bookingLimitService.assertWithinLimit({ userId, tripId }, client);
        const created = await bookingRepository.insertBooking({ tripId, seatId, userId }, client);
        await holdRepository.markHoldStatus(holdId, 'CONFIRMED', client);
        return created;
      });
    } catch (error) {
      if (error.code === '23505') throw makeError('G4_SEAT_NOT_AVAILABLE', 'This seat is no longer available.');
      throw error;
    }
    return addTripAndSeatDetails(booking);
  }

  async function getBookingById({ userId, bookingId }) {
    const booking = await bookingRepository.findBookingById(bookingId);
    if (!booking || String(booking.userId) !== String(userId)) {
      throw makeError('G4_BOOKING_NOT_FOUND', 'Booking was not found.', 404);
    }
    return addTripAndSeatDetails(booking);
  }

  return { confirmBooking, getBookingById };
}

const defaultService = createBookingService();
module.exports = { createBookingService, ...defaultService };
