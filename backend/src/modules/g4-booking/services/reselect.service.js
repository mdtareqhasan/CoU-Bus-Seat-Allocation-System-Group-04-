const tripGateway = require('../integration/tripGateway');
const bookingRepository = require('../repositories/booking.repository');
const seatHoldRepository = require('../repositories/seatHold.repository');
const holdService = require('./hold.service');

// Repository transaction support is supplied by the booking-core owner.
async function reselectSeat({ userId, bookingId, newSeatId, newHoldId }) {
  if (typeof bookingRepository.withTransaction !== 'function') {
    const error = new Error('Seat change is waiting for booking transaction support.');
    error.code = 'G4_TRIP_NOT_BOOKABLE';
    throw error;
  }

  return bookingRepository.withTransaction(async (client) => {
    const findBooking = bookingRepository.lockBookingById || bookingRepository.findBookingById;
    const booking = await findBooking(bookingId, client);
    if (!booking || String(booking.userId) !== String(userId)) {
      const error = new Error('Booking was not found.');
      error.code = 'G4_BOOKING_NOT_FOUND';
      throw error;
    }
    if (booking.status !== 'CONFIRMED') {
      const error = new Error('Only a confirmed booking can change seats.');
      error.code = 'G4_BOOKING_NOT_FOUND';
      throw error;
    }

    const trip = booking.trip || await tripGateway.getTripById(booking.tripId);
    if (!trip || new Date(trip.bookingCloseTime) <= new Date()) {
      const error = new Error('The seat change window is closed.');
      error.code = 'G4_BOOKING_WINDOW_CLOSED';
      throw error;
    }

    await holdService.assertHoldValid({
      holdId: newHoldId, userId, tripId: booking.tripId, seatId: newSeatId,
    }, client);
    if (typeof bookingRepository.updateBookingSeat !== 'function') {
      throw new Error('Booking repository must provide updateBookingSeat for reselection.');
    }
    const updated = await bookingRepository.updateBookingSeat(bookingId, newSeatId, client);
    await seatHoldRepository.markHoldStatus(newHoldId, 'CONFIRMED', client);
    return updated;
  });
}

module.exports = { reselectSeat };
