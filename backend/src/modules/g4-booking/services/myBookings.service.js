const bookingRepository = require('../repositories/booking.repository');
const tripGateway = require('../integration/tripGateway');

async function listUpcomingBookings({ userId, now = new Date() }) {
  if (typeof bookingRepository.findActiveBookingsByUser !== 'function') return [];
  const bookings = await bookingRepository.findActiveBookingsByUser(userId);
  const withTrips = await Promise.all((bookings || []).map(async (booking) => {
    const trip = booking.trip || await tripGateway.getTripById(booking.tripId);
    if (!trip || booking.status !== 'CONFIRMED' || new Date(trip.departureTime) < now) return null;
    return { ...booking, routeName: trip.routeName, departureTime: trip.departureTime };
  }));
  return withTrips.filter(Boolean).sort((a, b) =>
    new Date(a.departureTime) - new Date(b.departureTime));
}

module.exports = { listUpcomingBookings };
