const tripGateway = require('../integration/tripGateway');
const bookingRepository = require('../repositories/booking.repository');

const MAX_BOOKINGS_PER_DIRECTION_PER_DAY = 1;

function toDhakaDay(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const timestamp = new Date(value);
  if (!Number.isFinite(timestamp.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(timestamp);
  const values = Object.fromEntries(parts.map(({ type, value: partValue }) => [type, partValue]));
  return values.year + '-' + values.month + '-' + values.day;
}

function codedError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

async function countActiveBookingsForDirectionDay({ userId, direction, date }, client) {
  if (typeof bookingRepository.findActiveBookingsByUser !== 'function') {
    throw codedError('G4_INTERNAL_ERROR', 'Booking data is unavailable.');
  }
  const targetDay = toDhakaDay(date);
  if (!targetDay || !['TO_CAMPUS', 'FROM_CAMPUS'].includes(direction)) {
    throw codedError('G4_VALIDATION_FAILED', 'Direction or travel date is invalid.');
  }

  const bookings = await bookingRepository.findActiveBookingsByUser(userId, client);
  if (!Array.isArray(bookings)) throw codedError('G4_INTERNAL_ERROR', 'Booking data is unavailable.');
  const matches = await Promise.all(bookings.filter((booking) => booking.status === 'CONFIRMED')
    .map(async (booking) => {
      const trip = booking.trip || await tripGateway.getTripById(booking.tripId);
      if (!trip || !trip.direction || !trip.departureTime) {
        throw codedError('G4_INTERNAL_ERROR', 'Booking trip information is unavailable.');
      }
      return trip.direction === direction && toDhakaDay(trip.departureTime) === targetDay;
    }));
  return matches.filter(Boolean).length;
}

async function assertWithinLimit({ userId, tripId }, client) {
  if (!client?.query) {
    throw codedError('G4_INTERNAL_ERROR', 'Booking limit checks require the booking transaction.');
  }
  const trip = await tripGateway.getTripById(tripId);
  if (!trip || !trip.direction || !trip.departureTime) {
    throw codedError('G4_TRIP_NOT_BOOKABLE', 'Trip was not found or its date information is invalid.');
  }
  const day = toDhakaDay(trip.departureTime);
  if (!day) throw codedError('G4_TRIP_NOT_BOOKABLE', 'Trip date information is invalid.');

  // This lock and the booking count must use the same transaction as insertion.
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [userId + ':' + trip.direction + ':' + day]);
  const count = await countActiveBookingsForDirectionDay({
    userId, direction: trip.direction, date: day,
  }, client);
  if (count >= MAX_BOOKINGS_PER_DIRECTION_PER_DAY) {
    throw codedError('G4_BOOKING_LIMIT_REACHED', 'You already have a booking for this direction and day.');
  }
}

module.exports = { assertWithinLimit, countActiveBookingsForDirectionDay, toDhakaDay };
