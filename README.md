# CoU Bus Seat Allocation

Group 4 builds the seat search, seat selection, temporary hold, booking confirmation, upcoming bookings, and seat reselection flow for the CoU Bus Seat Allocation System.

## Technology

- **Frontend:** React
- **Backend:** Node.js with Express
- **Database:** PostgreSQL
- **API:** REST under `/api/g4`, authenticated with the existing JWT
- **API documentation:** OpenAPI 3 and Swagger UI

## Current project status

This workspace contains the Group 4 scaffold and integration artifacts. The real application entry points and Git repository are not included here, and the M1–M4 feature implementations are still pending. Placeholder files show where each member should add their work.

The React + Node.js stack is final. Before connecting the module to the other groups, agree on the exact trip and seat-map fields with Groups 2 and 3.

## What is included

| Location | Contents |
|---|---|
| `backend/src/modules/g4-booking/` | Express router, Swagger UI route, Group 2/3 fixture gateways, OpenAPI spec, seed SQL, and backend owner folders |
| `frontend/src/modules/g4-booking/` | React route placeholder, MSW mock handlers, and frontend owner folders |
| `data/g4_seed.json` | Sample routes, trips, a 40-seat layout, and 20 test users |
| `docs/group4/API-contract.md` | Endpoint paths, payloads, and response shapes |
| `docs/group4/ER-diagram.svg` | Booking and seat-hold entity relationship diagram |
| `docs/group4/TEST-REPORT.md` | Checklist and template for recording test results |
| `tests/g4-booking/` | Jest tests for the temporary fixture gateways |

## Quick start

Use Node.js 20 or newer. From the project root:

```bash
npm install
```

Copy `.env.example` to `.env`, then set the database URL and the environment values required by the main application. Never commit `.env` or real credentials.

The module router is exported from `backend/src/modules/g4-booking/index.js`. In the main Express app, mount it at `/api/g4`. If the main app applies JWT authentication globally, keep that middleware in front of the G4 router. Swagger UI is available at `/api/g4/docs` after the router is mounted.

Mount `frontend/src/modules/g4-booking/g4Routes.jsx` from the main React router when the M3 and M4 pages are ready. Set `VITE_API_BASE_URL` to the API base URL expected by the frontend API client.

## API overview

Every endpoint uses a bearer JWT. Errors follow this shape:

```json
{
  "error": {
    "code": "G4_SEAT_NOT_AVAILABLE",
    "message": "Seat is not available."
  }
}
```

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/g4/trips/search` | Search bookable trips |
| `GET` | `/api/g4/trips/:tripId/seats` | Read a trip's seat map and seat statuses |
| `POST` | `/api/g4/trips/:tripId/seats/:seatId/hold` | Temporarily hold a seat |
| `DELETE` | `/api/g4/holds/:holdId` | Release a hold |
| `POST` | `/api/g4/bookings` | Confirm a booking from a valid hold |
| `GET` | `/api/g4/bookings/:bookingId` | Read a booking |
| `GET` | `/api/g4/bookings/upcoming` | List upcoming bookings |
| `POST` | `/api/g4/bookings/:bookingId/reselect` | Change a booked seat while allowed |

See [the full API contract](docs/group4/API-contract.md) and [OpenAPI spec](backend/src/modules/g4-booking/docs/openapi.g4.yaml) for request parameters and response details.

## Team ownership

- **M1:** Booking core, holds, database migration, confirmation transaction, and expiry job
- **M2:** Trip search, seat status, booking limit, upcoming bookings, and reselection rules
- **M3:** React trip search and upcoming bookings pages
- **M4:** React seat map, hold timer, confirmation, and reselection UI
- **M5:** Scaffold, fixtures and adapters, mocks, API/ER documentation, integration tests, wiring, and merge coordination

Each member should implement only the files assigned to them in the implementation plan. Shared app entry points and package files are coordinated by M5.

## Local development checks

After the feature code and main application are connected, run:

```bash
npm test
npm run docs:validate
```

The current tests cover only the fixture gateways. The concurrency, expiry, API, and React component tests listed in the implementation plan still need to be added as M1–M4 code becomes available. Do not treat the current scaffold as an end-to-end ready application.

## Git workflow

Work in the agreed Group 4 integration branch and each member's feature branch. M5 reviews and merges feature branches into `group_4`; Group 4 submits the final PR to `main` with instructor approval. Check `git status` and stage only your owned files before committing. Suggested commit format: `feat(g4): short description`.
