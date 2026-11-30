const tripGateway = require('../integration/tripGateway');
const seatMapGateway = require('../integration/seatMapGateway');
const bookingRepository = require('../repositories/booking.repository');
const seatHoldRepository = require('../repositories/seatHold.repository');
const holdService = require('./hold.service');
const bookingLimitService = require('./bookingLimit.service');

function makeError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

async function addTripAndSeatDetails(booking) {
  if (!booking) return null;
  const [trip, seats] = await Promise.all([
    tripGateway.getTripById(booking.tripId),
    seatMapGateway.getSeatsForTrip(booking.tripId),
  ]);
  const seat = (seats || []).find((item) => String(item.seatId) === String(booking.seatId));
  return {
    ...booking,
    routeName: trip?.routeName,
    departureTime: trip?.departureTime,
    seatNumber: seat?.seatNumber,
  };
}

async function confirmBooking({ userId, tripId, seatId, holdId }) {
  let booking;
  try {
    booking = await bookingRepository.withTransaction(async (client) => {
      await holdService.assertHoldValid({ holdId, userId, tripId, seatId }, client);
      await bookingLimitService.assertWithinLimit({ userId, tripId }, client);
      const created = await bookingRepository.insertBooking({
        bookingRef: bookingRepository.generateBookingRef(), tripId, seatId, userId,
      }, client);
      await seatHoldRepository.markHoldStatus(holdId, 'CONFIRMED', client);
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
    throw makeError('G4_BOOKING_NOT_FOUND', 'Booking was not found.');
  }
  return addTripAndSeatDetails(booking);
}

module.exports = { confirmBooking, getBookingById };
