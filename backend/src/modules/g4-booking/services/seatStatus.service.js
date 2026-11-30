const seatMapGateway = require('../integration/seatMapGateway');
const seatHoldRepository = require('../repositories/seatHold.repository');
const bookingRepository = require('../repositories/booking.repository');
const SEAT_STATUS = { AVAILABLE: 'AVAILABLE', BOOKED: 'BOOKED', HELD: 'HELD', OUT_OF_SERVICE: 'OUT_OF_SERVICE' };
const HOLD_STATUS = { ACTIVE: 'ACTIVE' };
const BOOKING_STATUS = { CONFIRMED: 'CONFIRMED', BOARDED: 'BOARDED' };

function computeSeatStatus(seat, { bookedSeatIds, activeHoldsBySeatId, outOfServiceSeatIds, userId }) {
  const seatId = String(seat.seatId);
  const hold = activeHoldsBySeatId instanceof Map
    ? activeHoldsBySeatId.get(seatId)
    : activeHoldsBySeatId?.[seatId];
  const booked = bookedSeatIds instanceof Set
    ? bookedSeatIds.has(seatId)
    : Array.from(bookedSeatIds || []).some((id) => String(id) === seatId);
  const outOfService = outOfServiceSeatIds instanceof Set
    ? outOfServiceSeatIds.has(seatId)
    : Array.from(outOfServiceSeatIds || []).some((id) => String(id) === seatId);

  let status = SEAT_STATUS.AVAILABLE;
  if (outOfService || seat.status === SEAT_STATUS.OUT_OF_SERVICE) status = SEAT_STATUS.OUT_OF_SERVICE;
  else if (booked) status = SEAT_STATUS.BOOKED;
  else if (hold) status = SEAT_STATUS.HELD;

  return { ...seat, status, heldByMe: status === SEAT_STATUS.HELD && String(hold.userId) === String(userId) };
}

async function getTripSeatMap({ tripId, userId }) {
  const hasHoldRepository = typeof seatHoldRepository.findActiveHoldsByTrip === 'function';
  const hasBookingRepository = typeof bookingRepository.findConfirmedBookingsByTrip === 'function';
  const [seats, layout, holds, bookings] = await Promise.all([
    seatMapGateway.getSeatsForTrip(tripId),
    seatMapGateway.getLayoutForTrip(tripId),
    hasHoldRepository ? seatHoldRepository.findActiveHoldsByTrip(tripId) : [],
    hasBookingRepository ? bookingRepository.findConfirmedBookingsByTrip(tripId) : [],
  ]);
  const now = Date.now();
  const activeHolds = (holds || []).filter((hold) =>
    hold.status === HOLD_STATUS.ACTIVE && new Date(hold.expiresAt).getTime() > now);
  const activeHoldsBySeatId = new Map(activeHolds.map((hold) => [String(hold.seatId), hold]));
  const bookedSeatIds = new Set((bookings || [])
    .filter((booking) => [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.BOARDED].includes(booking.status))
    .map((booking) => String(booking.seatId)));
  // Keep scaffold seat states visible when the database has no records yet.
  if (!(bookings || []).length) {
    (seats || []).filter((seat) => seat.status === SEAT_STATUS.BOOKED)
      .forEach((seat) => bookedSeatIds.add(String(seat.seatId)));
  }
  const outOfServiceSeatIds = new Set((seats || [])
    .filter((seat) => seat.status === SEAT_STATUS.OUT_OF_SERVICE)
    .map((seat) => String(seat.seatId)));
  if (!(holds || []).length) {
    (seats || []).filter((seat) => seat.status === SEAT_STATUS.HELD)
      .forEach((seat) => activeHoldsBySeatId.set(String(seat.seatId), { userId: null }));
  }

  return {
    tripId: Number(tripId),
    serverTime: new Date(now).toISOString(),
    layout,
    seats: (seats || []).map((seat) => computeSeatStatus(seat, {
      bookedSeatIds, activeHoldsBySeatId, outOfServiceSeatIds, userId,
    })),
  };
}

module.exports = { getTripSeatMap, computeSeatStatus };
