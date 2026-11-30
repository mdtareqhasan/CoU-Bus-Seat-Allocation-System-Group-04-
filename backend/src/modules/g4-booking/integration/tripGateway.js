const trips = require('../../../../../data/g4_seed.json').trips;

function getBookableTrips({ routeId, direction, date }) {
  return trips.filter((trip) =>
    (routeId == null || String(trip.routeId) === String(routeId)) &&
    (direction == null || trip.direction === direction) &&
    (date == null || trip.departureTime.slice(0, 10) === date));
}

function getTripById(tripId) {
  return trips.find((trip) => String(trip.tripId) === String(tripId)) || null;
}

module.exports = { getBookableTrips, getTripById };
