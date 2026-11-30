const tripGateway = require('../integration/tripGateway');
const seatMapGateway = require('../integration/seatMapGateway');
const seatHoldRepository = require('../repositories/seatHold.repository');
const bookingRepository = require('../repositories/booking.repository');

const HOLD_DURATION_MS = 5 * 60 * 1000;

function makeError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

async function assertHoldValid({ holdId, userId, tripId, seatId }, client) {
  const hold = await seatHoldRepository.findHoldById(holdId, client);
  if (!hold) throw makeError('G4_HOLD_NOT_FOUND', 'Seat hold was not found.');
  if (String(hold.userId) !== String(userId) || String(hold.tripId) !== String(tripId) || String(hold.seatId) !== String(seatId)) {
    throw makeError('G4_HOLD_NOT_FOUND', 'This seat hold does not match your booking request.');
  }
  if (hold.status !== 'ACTIVE' || new Date(hold.expiresAt).getTime() <= Date.now()) {
    throw makeError('G4_HOLD_EXPIRED', 'Your seat hold has expired. Please choose the seat again.');
  }
  return hold;
}

async function createHold({ userId, tripId, seatId }) {
  const trip = await tripGateway.getTripById(tripId);
  if (!trip || new Date(trip.bookingCloseTime).getTime() <= Date.now()) {
    throw makeError('G4_TRIP_NOT_BOOKABLE', 'This trip is not open for booking.');
  }
  const seats = await seatMapGateway.getSeatsForTrip(tripId);
  const seat = seats.find((item) => String(item.seatId) === String(seatId));
  if (!seat) throw makeError('G4_SEAT_NOT_AVAILABLE', 'This seat was not found for the trip.');
  if (seat.status === 'OUT_OF_SERVICE') throw makeError('G4_SEAT_NOT_AVAILABLE', 'This seat is out of service.');
  if (seat.status === 'BOOKED') throw makeError('G4_SEAT_NOT_AVAILABLE', 'This seat has already been booked.');
  if (seat.status === 'HELD') throw makeError('G4_SEAT_HELD_BY_OTHER', 'Another rider is choosing this seat.');

  try {
    return await bookingRepository.withTransaction(async (client) => {
      await seatHoldRepository.expireOverdueHolds(new Date(), client);
      const [bookings, existingHold] = await Promise.all([
        bookingRepository.findConfirmedBookingsByTrip(tripId, client),
        seatHoldRepository.findActiveHoldBySeat(tripId, seatId, client),
      ]);
      if ((bookings || []).some((booking) => String(booking.seatId) === String(seatId))) {
        throw makeError('G4_SEAT_NOT_AVAILABLE', 'This seat has already been booked.');
      }
      if (existingHold) {
        if (String(existingHold.userId) === String(userId)) return existingHold;
        throw makeError('G4_SEAT_HELD_BY_OTHER', 'Another rider is choosing this seat.');
      }
      return seatHoldRepository.insertHold({
        tripId, seatId, userId, expiresAt: new Date(Date.now() + HOLD_DURATION_MS),
      }, client);
    });
  } catch (error) {
    if (error.code === '23505') throw makeError('G4_SEAT_NOT_AVAILABLE', 'This seat is no longer available.');
    throw error;
  }
}

async function releaseHold({ userId, holdId }) {
  const hold = await seatHoldRepository.findHoldById(holdId);
  if (!hold || String(hold.userId) !== String(userId)) throw makeError('G4_HOLD_NOT_FOUND', 'Seat hold was not found.');
  if (hold.status === 'ACTIVE') await seatHoldRepository.markHoldStatus(holdId, 'RELEASED');
}

async function releaseOverdueHolds() {
  return seatHoldRepository.expireOverdueHolds(new Date());
}

module.exports = { createHold, releaseHold, releaseOverdueHolds, assertHoldValid };
