const tripGateway = require('../integration/tripGateway');
const bookingRepository = require('../repositories/booking.repository');

const MAX_BOOKINGS_PER_DIRECTION_PER_DAY = 1;
const BOOKING_LIMIT_REACHED = 'G4_BOOKING_LIMIT_REACHED';

function sameLocalDay(first, second) {
  const firstDay = String(first).slice(0, 10);
  const secondDay = String(second).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(firstDay) && firstDay === secondDay;
}

async function countActiveBookingsForDirectionDay({ userId, direction, date }, client) {
  if (typeof bookingRepository.findActiveBookingsByUser !== 'function') return 0;
  const bookings = await bookingRepository.findActiveBookingsByUser(userId, client);
  const matches = await Promise.all((bookings || []).map(async (booking) => {
    const trip = booking.trip || await tripGateway.getTripById(booking.tripId);
    return trip && trip.direction === direction && sameLocalDay(trip.departureTime, date);
  }));
  return matches.filter(Boolean).length;
}

async function assertWithinLimit({ userId, tripId }, client) {
  const trip = await tripGateway.getTripById(tripId);
  if (!trip) {
    const error = new Error('Trip was not found.');
    error.code = 'G4_TRIP_NOT_BOOKABLE';
    throw error;
  }
  if (client?.query) {
    const day = String(trip.departureTime).slice(0, 10);
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [userId + ':' + trip.direction + ':' + day]);
  }
  const count = await countActiveBookingsForDirectionDay({
    userId, direction: trip.direction, date: trip.departureTime,
  }, client);
  if (count >= MAX_BOOKINGS_PER_DIRECTION_PER_DAY) {
    const error = new Error('You already have a booking for this direction and day.');
    error.code = BOOKING_LIMIT_REACHED;
    throw error;
  }
}

module.exports = { assertWithinLimit, countActiveBookingsForDirectionDay };
