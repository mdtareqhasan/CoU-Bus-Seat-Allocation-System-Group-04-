const tripGateway = require('../integration/tripGateway');
const seatMapGateway = require('../integration/seatMapGateway');
const bookingRepository = require('../repositories/booking.repository');
const seatHoldRepository = require('../repositories/seatHold.repository');
const holdService = require('./hold.service');

function codedError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

async function reselectSeat({ userId, bookingId, newSeatId, newHoldId }) {
  if (typeof bookingRepository.withTransaction !== 'function' ||
      typeof bookingRepository.lockBookingById !== 'function' ||
      typeof bookingRepository.updateBookingSeat !== 'function') {
    throw codedError('G4_INTERNAL_ERROR', 'Booking transaction support is unavailable.');
  }

  let updated;
  let trip;
  let seat;
  try {
    const result = await bookingRepository.withTransaction(async (client) => {
      const booking = await bookingRepository.lockBookingById(bookingId, client);
      if (!booking) throw codedError('G4_BOOKING_NOT_FOUND', 'Booking was not found.');
      if (String(booking.userId) !== String(userId)) {
        throw codedError('G4_FORBIDDEN', 'You cannot change another rider’s booking.');
      }
      if (booking.status !== 'CONFIRMED') {
        throw codedError('G4_BOOKING_NOT_FOUND', 'Only a confirmed booking can change seats.');
      }
      if (String(booking.seatId) === String(newSeatId)) {
        throw codedError('G4_VALIDATION_FAILED', 'Choose a different seat.');
      }

      trip = booking.trip || await tripGateway.getTripById(booking.tripId);
      const departureTime = new Date(trip?.departureTime).getTime();
      const bookingCloseTime = new Date(trip?.bookingCloseTime).getTime();
      if (!trip || String(trip.tripId) !== String(booking.tripId) ||
          typeof trip.routeName !== 'string' || !trip.routeName ||
          !Number.isFinite(departureTime) || !Number.isFinite(bookingCloseTime) ||
          bookingCloseTime > departureTime) {
        throw codedError('G4_TRIP_NOT_BOOKABLE', 'Trip information is unavailable.');
      }
      if (bookingCloseTime <= Date.now() || departureTime <= Date.now()) {
        throw codedError('G4_BOOKING_WINDOW_CLOSED', 'The seat change window is closed.');
      }

      await holdService.assertHoldValid({
        holdId: newHoldId, userId, tripId: booking.tripId, seatId: newSeatId,
      }, client);
      const seats = await seatMapGateway.getSeatsForTrip(booking.tripId);
      seat = (seats || []).find((item) => String(item.seatId) === String(newSeatId));
      if (!seat?.seatNumber || seat.status === 'OUT_OF_SERVICE') {
        throw codedError('G4_SEAT_NOT_AVAILABLE', 'The selected seat is not available.');
      }

      const changed = await bookingRepository.updateBookingSeat(bookingId, newSeatId, client);
      if (!changed) throw codedError('G4_BOOKING_NOT_FOUND', 'Booking could not be updated.');
      const confirmedHold = await seatHoldRepository.markHoldStatus(newHoldId, 'CONFIRMED', client);
      if (!confirmedHold || confirmedHold.status !== 'CONFIRMED') {
        throw codedError('G4_HOLD_NOT_FOUND', 'Seat hold could not be confirmed.');
      }
      return changed;
    });
    updated = result;
  } catch (error) {
    if (error.code === '23505') {
      throw codedError('G4_SEAT_NOT_AVAILABLE', 'This seat is no longer available.');
    }
    throw error;
  }

  return {
    bookingId: updated.bookingId,
    bookingRef: updated.bookingRef,
    status: updated.status,
    tripId: Number(updated.tripId),
    routeName: trip.routeName,
    departureTime: trip.departureTime,
    seatId: Number(updated.seatId),
    seatNumber: seat.seatNumber,
    createdAt: updated.createdAt,
  };
}

module.exports = { reselectSeat };
