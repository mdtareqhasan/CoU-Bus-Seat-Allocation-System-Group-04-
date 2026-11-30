const { http, HttpResponse } = require('msw');

const trips = [
  { tripId: 101, routeId: 1, routeName: 'Campus - Kandirpar', direction: 'TO_CAMPUS', departureTime: '2026-12-01T07:30:00+06:00', bookingCloseTime: '2026-12-01T06:30:00+06:00', capacity: 40, booked: 31, remaining: 9, bookingOpen: true }
];
const seats = [
  { seatId: 5001, seatNumber: 'A1', row: 1, col: 1, category: 'GENERAL', status: 'AVAILABLE', heldByMe: false },
  { seatId: 5002, seatNumber: 'A2', row: 1, col: 2, category: 'GENERAL', status: 'BOOKED', heldByMe: false },
  { seatId: 5003, seatNumber: 'A3', row: 1, col: 4, category: 'GENERAL', status: 'HELD', heldByMe: false },
  { seatId: 5004, seatNumber: 'A4', row: 1, col: 5, category: 'GENERAL', status: 'OUT_OF_SERVICE', heldByMe: false }
];
const handlers = [
  http.get('*/api/g4/trips/search', () => HttpResponse.json({ trips })),
  http.get('*/api/g4/trips/:tripId/seats', ({ params }) => HttpResponse.json({
    tripId: Number(params.tripId), serverTime: new Date().toISOString(),
    layout: { rows: 10, cols: 5, aisleAfterCol: 2, driver: { row: 0, col: 0 }, doors: [{ row: 0, col: 4 }] }, seats
  })),
  http.post('*/api/g4/trips/:tripId/seats/:seatId/hold', ({ params }) => HttpResponse.json({
    holdId: '00000000-0000-4000-8000-000000000001', tripId: Number(params.tripId), seatId: Number(params.seatId),
    expiresAt: new Date(Date.now() + 300000).toISOString(), serverTime: new Date().toISOString()
  }, { status: 201 })),
  http.delete('*/api/g4/holds/:holdId', () => new HttpResponse(null, { status: 204 })),
  http.post('*/api/g4/bookings', () => HttpResponse.json({ booking: {
    bookingId: '00000000-0000-4000-8000-000000000002', bookingRef: 'CB-7K2M9Q', status: 'CONFIRMED', tripId: 101,
    routeName: 'Campus - Kandirpar', departureTime: '2026-12-01T07:30:00+06:00', seatId: 5001, seatNumber: 'A1', createdAt: new Date().toISOString()
  } }, { status: 201 })),
  http.get('*/api/g4/bookings/upcoming', () => HttpResponse.json({ bookings: [] })),
  http.get('*/api/g4/bookings/:bookingId', () => HttpResponse.json({ booking: {
    bookingId: '00000000-0000-4000-8000-000000000002', bookingRef: 'CB-7K2M9Q', status: 'CONFIRMED', tripId: 101,
    routeName: 'Campus - Kandirpar', departureTime: '2026-12-01T07:30:00+06:00', seatId: 5001, seatNumber: 'A1', createdAt: new Date().toISOString()
  } })),
  http.post('*/api/g4/bookings/:bookingId/reselect', () => HttpResponse.json({ error: { code: 'G4_SEAT_NOT_AVAILABLE', message: 'Seat is not available.' } }, { status: 409 }))
];

module.exports = { handlers };
