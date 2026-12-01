const tripGateway = require('../integration/tripGateway');
const seatMapGateway = require('../integration/seatMapGateway');
const seatHoldRepository = require('../repositories/seatHold.repository');
const bookingRepository = require('../repositories/booking.repository');

const SEAT_STATUS = { AVAILABLE: 'AVAILABLE', BOOKED: 'BOOKED', HELD: 'HELD', OUT_OF_SERVICE: 'OUT_OF_SERVICE' };

function hasId(collection, id) {
  if (collection instanceof Set) return collection.has(String(id));
  if (Array.isArray(collection)) return collection.some((value) => String(value) === String(id));
  return false;
}

function computeSeatStatus(seat, { bookedSeatIds, activeHoldsBySeatId, outOfServiceSeatIds, userId }) {
  const seatId = String(seat.seatId);
  const hold = activeHoldsBySeatId instanceof Map
    ? activeHoldsBySeatId.get(seatId)
    : activeHoldsBySeatId?.[seatId];
  const isOutOfService = hasId(outOfServiceSeatIds, seatId) || seat.status === SEAT_STATUS.OUT_OF_SERVICE;
  const isBooked = hasId(bookedSeatIds, seatId);
  const status = isOutOfService ? SEAT_STATUS.OUT_OF_SERVICE
    : isBooked ? SEAT_STATUS.BOOKED
      : hold ? SEAT_STATUS.HELD : SEAT_STATUS.AVAILABLE;

  return {
    seatId: Number(seat.seatId),
    seatNumber: seat.seatNumber,
    row: Number(seat.row),
    col: Number(seat.col),
    category: seat.category,
    status,
    heldByMe: status === SEAT_STATUS.HELD && String(hold?.userId) === String(userId),
  };
}

function integrationError(message) {
  const error = new Error(message);
  error.code = 'G4_INTERNAL_ERROR';
  return error;
}

async function getTripSeatMap({ tripId, userId }) {
  const trip = await tripGateway.getTripById(tripId);
  if (!trip) {
    const error = new Error('Trip was not found.');
    error.code = 'G4_TRIP_NOT_BOOKABLE';
    throw error;
  }

  const [seats, layout, holds, bookings] = await Promise.all([
    seatMapGateway.getSeatsForTrip(tripId),
    seatMapGateway.getLayoutForTrip(tripId),
    seatHoldRepository.findActiveHoldsByTrip(tripId),
    bookingRepository.findConfirmedBookingsByTrip(tripId),
  ]);
  if (!Array.isArray(seats) || !layout || typeof layout !== 'object' ||
      !Array.isArray(holds) || !Array.isArray(bookings)) {
    throw integrationError('Seat map or booking data is unavailable.');
  }
  const invalidSeat = seats.some((seat) =>
    !Number.isInteger(Number(seat.seatId)) || Number(seat.seatId) <= 0 ||
    typeof seat.seatNumber !== 'string' || !seat.seatNumber ||
    !Number.isInteger(Number(seat.row)) || Number(seat.row) < 1 ||
    !Number.isInteger(Number(seat.col)) || Number(seat.col) < 1 ||
    typeof seat.category !== 'string' || !seat.category);
  if (invalidSeat) throw integrationError('Seat map contains invalid seat information.');

  const now = Date.now();
  const activeHoldsBySeatId = new Map((holds || [])
    .filter((hold) => hold.status === 'ACTIVE' && new Date(hold.expiresAt).getTime() > now)
    .map((hold) => [String(hold.seatId), hold]));
  const bookedSeatIds = new Set((bookings || [])
    .filter((booking) => ['CONFIRMED', 'BOARDED'].includes(booking.status))
    .map((booking) => String(booking.seatId)));
  const outOfServiceSeatIds = new Set(seats
    .filter((seat) => seat.status === SEAT_STATUS.OUT_OF_SERVICE)
    .map((seat) => String(seat.seatId)));

  return {
    tripId: Number(tripId),
    serverTime: new Date(now).toISOString(),
    layout,
    seats: seats.map((seat) => computeSeatStatus(seat, {
      bookedSeatIds, activeHoldsBySeatId, outOfServiceSeatIds, userId,
    })),
  };
}

module.exports = { getTripSeatMap, computeSeatStatus };
