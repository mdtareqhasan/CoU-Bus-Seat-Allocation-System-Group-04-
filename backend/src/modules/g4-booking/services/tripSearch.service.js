const tripGateway = require('../integration/tripGateway');
const bookingRepository = require('../repositories/booking.repository');

function dhakaDate(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const part = Object.fromEntries(parts.map(({ type, value: partValue }) => [type, partValue]));
  return part.year + '-' + part.month + '-' + part.day;
}

function validTrip(trip) {
  const departureTime = new Date(trip?.departureTime).getTime();
  const bookingCloseTime = new Date(trip?.bookingCloseTime).getTime();
  return trip && Number.isInteger(Number(trip.tripId)) && Number(trip.tripId) > 0 &&
    Number.isInteger(Number(trip.routeId)) && Number(trip.routeId) > 0 &&
    typeof trip.routeName === 'string' && trip.routeName.length > 0 &&
    ['TO_CAMPUS', 'FROM_CAMPUS'].includes(trip.direction) &&
    Number.isFinite(departureTime) && Number.isFinite(bookingCloseTime) && bookingCloseTime <= departureTime &&
    Number.isInteger(Number(trip.capacity)) && Number(trip.capacity) > 0;
}

async function searchBookableTrips({ routeId, direction, date }) {
  const trips = await tripGateway.getBookableTrips({ routeId, direction, date });
  if (!Array.isArray(trips)) {
    const error = new Error('Trip search data is unavailable.');
    error.code = 'G4_INTERNAL_ERROR';
    throw error;
  }
  if (typeof bookingRepository.findConfirmedBookingsByTrip !== 'function') {
    const error = new Error('Live booking counts are unavailable.');
    error.code = 'G4_INTERNAL_ERROR';
    throw error;
  }

  const now = Date.now();
  const matchingTrips = trips.filter((trip) => validTrip(trip) && (!date || dhakaDate(trip.departureTime) === date));
  const results = await Promise.all(matchingTrips.map(async (trip) => {
    const bookings = await bookingRepository.findConfirmedBookingsByTrip(trip.tripId);
    if (!Array.isArray(bookings)) {
      const error = new Error('Live booking counts are unavailable.');
      error.code = 'G4_INTERNAL_ERROR';
      throw error;
    }
    const bookedSeatIds = new Set(bookings
      .filter((booking) => ['CONFIRMED', 'BOARDED'].includes(booking.status))
      .map((booking) => String(booking.seatId)));
    const capacity = Number(trip.capacity);
    const booked = bookedSeatIds.size;
    const remaining = Math.max(0, capacity - booked);
    const bookingOpen = remaining > 0 && new Date(trip.bookingCloseTime).getTime() > now &&
      new Date(trip.departureTime).getTime() > now;
    if (!bookingOpen) return null;
    return {
      tripId: Number(trip.tripId),
      routeId: Number(trip.routeId),
      routeName: trip.routeName,
      direction: trip.direction,
      departureTime: trip.departureTime,
      bookingCloseTime: trip.bookingCloseTime,
      capacity,
      booked,
      remaining,
      bookingOpen,
    };
  }));
  return results.filter(Boolean);
}

module.exports = { searchBookableTrips };
