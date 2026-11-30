const { getBookableTrips, getTripById } = require('../../backend/src/modules/g4-booking/integration/tripGateway');
const { getSeatsForTrip, getLayoutForTrip } = require('../../backend/src/modules/g4-booking/integration/seatMapGateway');

describe('Group 4 fixture gateways', () => {
  test('filters trips by route, direction and local departure date', () => {
    expect(getBookableTrips({ routeId: 1, direction: 'TO_CAMPUS', date: '2026-12-01' }).map((trip) => trip.tripId)).toEqual([101]);
  });

  test('looks up an existing trip and returns null for an unknown trip', () => {
    expect(getTripById(101).routeName).toBe('Campus - Kandirpar');
    expect(getTripById(999)).toBeNull();
  });

  test('provides seat fixtures and a 40-seat layout contract', () => {
    expect(getSeatsForTrip(101).map((seat) => seat.status)).toEqual(['AVAILABLE', 'BOOKED', 'HELD', 'OUT_OF_SERVICE']);
    expect(getLayoutForTrip(101)).toMatchObject({ rows: 10, cols: 5, aisleAfterCol: 2 });
  });
});
