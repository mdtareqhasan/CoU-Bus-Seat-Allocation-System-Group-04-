const bookingRepository = require('../repositories/booking.repository');
const tripGateway = require('../integration/tripGateway');
const seatMapGateway = require('../integration/seatMapGateway');

function integrationError(message) {
  const error = new Error(message);
  error.code = 'G4_INTERNAL_ERROR';
  return error;
}

async function listUpcomingBookings({ userId, now = new Date() }) {
  if (typeof bookingRepository.findActiveBookingsByUser !== 'function') {
    throw integrationError('Booking data is unavailable.');
  }
  const records = await bookingRepository.findActiveBookingsByUser(userId);
  if (!Array.isArray(records)) throw integrationError('Booking data is unavailable.');
  const upcoming = records.filter((booking) => booking.status === 'CONFIRMED');
  const enriched = await Promise.all(upcoming.map(async (booking) => {
    if (!booking.bookingId || !booking.bookingRef || !booking.tripId || !booking.seatId || !booking.createdAt) {
      throw integrationError('Booking record is incomplete.');
    }
    const trip = booking.trip || await tripGateway.getTripById(booking.tripId);
    if (!trip || !trip.routeName || !Number.isFinite(new Date(trip.departureTime).getTime())) {
      throw integrationError('Booking trip information is unavailable.');
    }
    if (new Date(trip.departureTime).getTime() < now.getTime()) return null;

    const seats = await seatMapGateway.getSeatsForTrip(booking.tripId);
    if (!Array.isArray(seats)) throw integrationError('Seat information is unavailable.');
    const seat = (seats || []).find((item) => String(item.seatId) === String(booking.seatId));
    if (!seat?.seatNumber) throw integrationError('Booking seat information is unavailable.');

    return {
      bookingId: booking.bookingId,
      bookingRef: booking.bookingRef,
      status: booking.status,
      tripId: Number(booking.tripId),
      routeName: trip.routeName,
      departureTime: trip.departureTime,
      seatId: Number(booking.seatId),
      seatNumber: seat.seatNumber,
      createdAt: booking.createdAt,
    };
  }));

  return enriched.filter(Boolean).sort((first, second) =>
    new Date(first.departureTime).getTime() - new Date(second.departureTime).getTime());
}

module.exports = { listUpcomingBookings };
