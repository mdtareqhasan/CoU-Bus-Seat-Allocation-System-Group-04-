const seed = require('../../../../../data/g4_seed.json');

function getSeatsForTrip(tripId) {
  return seed.seats.map((seat) => ({ ...seat, tripId: Number(tripId) }));
}

function getLayoutForTrip(_tripId) {
  return seed.layout;
}

module.exports = { getSeatsForTrip, getLayoutForTrip };
