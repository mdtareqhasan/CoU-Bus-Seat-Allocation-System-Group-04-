const { getBookableTrips, getTripById } = require('../../backend/src/modules/g4-booking/integration/tripGateway');
const { getSeatsForTrip, getLayoutForTrip } = require('../../backend/src/modules/g4-booking/integration/seatMapGateway');

describe('Group 4 fixture gateways', () => {
  test('filters trips by route, direction and local departure date', () => {
    const tomorrow = getTripById(101).departureTime.slice(0, 10);
    expect(getBookableTrips({ routeId: 1, direction: 'TO_CAMPUS', date: tomorrow }).map((trip) => trip.tripId)).toEqual([101]);
  });

  test('looks up an existing trip and returns null for an unknown trip', () => {
    expect(getTripById(101).routeName).toBe('Campus - Kandirpar');
    expect(getTripById(999)).toBeNull();
  });

  test('provides seat fixtures and a 40-seat layout contract', () => {
    const statuses = new Set(getSeatsForTrip(101).map((seat) => seat.status));
    expect(getSeatsForTrip(101)).toHaveLength(40);
    expect(statuses).toEqual(new Set(['AVAILABLE', 'BOOKED', 'HELD', 'OUT_OF_SERVICE']));
    expect(getLayoutForTrip(101)).toMatchObject({ rows: 10, cols: 5, aisleAfterCol: 2 });
  });
});
