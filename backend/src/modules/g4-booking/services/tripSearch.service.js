const tripGateway = require('../integration/tripGateway');

async function searchBookableTrips({ routeId, direction, date }) {
  const trips = await tripGateway.getBookableTrips({ routeId, direction, date });
  const now = Date.now();

  return trips.map((trip) => {
    const capacity = Number(trip.capacity) || 0;
    const booked = Number(trip.booked) || 0;
    const remaining = Math.max(0, capacity - booked);
    const bookingOpen = remaining > 0 && new Date(trip.bookingCloseTime).getTime() > now;

    return { ...trip, capacity, booked, remaining, bookingOpen };
  }).filter((trip) => trip.bookingOpen);
}

module.exports = { searchBookableTrips };
