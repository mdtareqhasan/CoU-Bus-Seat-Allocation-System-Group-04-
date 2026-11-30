# Group 4 API contract

Draft contract version 1.0. Base path: `/api/g4`. All routes require `Authorization: Bearer <JWT>`. Responses use JSON. Errors use `{ "error": { "code": "G4_...", "message": "..." } }`.

| Method | Path | Purpose | Success |
|---|---|---|---|
| GET | `/trips/search?routeId=&direction=&date=` | Search trips | `200 {trips: [...]}` |
| GET | `/trips/:tripId/seats` | Seat statuses and layout | `200 {tripId, serverTime, layout, seats}` |
| POST | `/trips/:tripId/seats/:seatId/hold` | Hold a seat for five minutes | `201 {holdId, tripId, seatId, expiresAt, serverTime}` |
| DELETE | `/holds/:holdId` | Release a hold | `204` |
| POST | `/bookings` | Confirm `{tripId, seatId, holdId}` | `201 {booking}` |
| GET | `/bookings/:bookingId` | Read one owned booking | `200 {booking}` |
| GET | `/bookings/upcoming` | List upcoming confirmed bookings by departure time | `200 {bookings}` |
| POST | `/bookings/:bookingId/reselect` | Change seat using `{newSeatId, newHoldId}` | `200 {booking}` |

Trip items include tripId, routeId, routeName, direction, departureTime, bookingCloseTime, capacity, booked, remaining and bookingOpen. Seat items include seatId, seatNumber, row, col, category, status (`AVAILABLE`, `BOOKED`, `HELD`, `OUT_OF_SERVICE`) and heldByMe. Booking objects include bookingId, bookingRef, status, tripId, routeName, departureTime, seatId, seatNumber and createdAt.

## Coordination needed

The implementation plan flags that the SRS names Spring Boot while this contract assumes Node/Express. Confirm the backend stack and the exact G2 trip and G3 seat-map fields before freezing or implementing against this draft. Groups 5/7 should use booking repository/service operations rather than editing G4 tables directly. Android/Flutter scope is also unconfirmed.
