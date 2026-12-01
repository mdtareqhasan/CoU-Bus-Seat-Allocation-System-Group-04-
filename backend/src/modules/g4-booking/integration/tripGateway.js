const trips = require('../../../../../data/g4_seed.json').trips;

function nextDhakaDate() {
  const shifted = new Date(Date.now() + 6 * 60 * 60 * 1000);
  shifted.setUTCDate(shifted.getUTCDate() + 1);
  return shifted.toISOString().slice(0, 10);
}

function localFixtureTrip(trip) {
  const date = nextDhakaDate();
  const departureClock = trip.departureTime.slice(11, 16);
  const bookingCloseClock = trip.bookingCloseTime.slice(11, 16);
  return {
    ...trip,
    departureTime: `${date}T${departureClock}:00+06:00`,
    bookingCloseTime: `${date}T${bookingCloseClock}:00+06:00`,
  };
}

function getBookableTrips({ routeId, direction, date }) {
  return trips.map(localFixtureTrip).filter((trip) =>
    (routeId == null || String(trip.routeId) === String(routeId)) &&
    (direction == null || trip.direction === direction) &&
    (date == null || trip.departureTime.slice(0, 10) === date));
}

function getTripById(tripId) {
  const trip = trips.find((item) => String(item.tripId) === String(tripId));
  return trip ? localFixtureTrip(trip) : null;
}

module.exports = { getBookableTrips, getTripById };
