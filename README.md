# CoU Bus Seat Allocation

Group 4's seat reservation module for Comilla University. Riders can search trips, view the seat map, hold a seat, confirm a booking, view upcoming bookings, and reselect a seat.

## Stack

- React + Vite frontend
- Node.js + Express REST API
- PostgreSQL booking storage
- OpenAPI 3 specification with Swagger UI

## Run locally

Requirements: Node.js 20+, npm, and Docker Desktop with Compose. If you already have PostgreSQL, you can use it instead of Docker and keep the `DATABASE_URL` in `.env` in sync.

1. Install JavaScript dependencies:

   ```powershell
   npm.cmd install
   ```

2. Create a local environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

   `.env` enables a local demo identity (`userId=1001`) for this standalone project. This is for local development only. In the full application, replace it with the university app's JWT middleware.

3. Start the local PostgreSQL service:

   ```powershell
   docker compose up -d db
   ```

4. Create the Group 4 tables and sample fixtures:

   ```powershell
   npm.cmd run db:setup
   ```

   This applies the G4 migration and inserts isolated sample fixture tables. It does not drop or reset existing tables.

5. Start the API and web app in two terminals, or together:

   ```powershell
   npm.cmd run dev
   ```

Open **http://localhost:5173**. The API health endpoint is **http://localhost:3000/health** and Swagger UI is **http://localhost:3000/api/g4/docs**. The Vite server proxies `/api` calls to Express.

The fixture trip date is set to tomorrow at runtime in Dhaka time. To see trips, leave the date blank or choose tomorrow's date.

## Useful commands

```powershell
npm.cmd test                 # Jest unit and app tests
npm.cmd run docs:validate    # Validate the OpenAPI document
npm.cmd run build            # Build the React frontend for production
npm.cmd run dev:backend      # Run only Express
npm.cmd run dev:frontend     # Run only Vite
```

The optional PostgreSQL integration suite is skipped unless `G4_TEST_DATABASE_URL` points to a disposable local database ending in `_test` and `G4_ALLOW_TEST_DB_RESET=YES` is explicitly set. It truncates booking tables in that dedicated test database.

## API routes

All G4 endpoints are under `/api/g4`. The standalone app uses a development-only local demo identity; connect the real app's JWT middleware before deployment.

| Method | Route | Description |
|---|---|---|
| `GET` | `/trips/search` | Search bookable trips |
| `GET` | `/trips/:tripId/seats` | Get a trip's seat map and availability |
| `POST` | `/trips/:tripId/seats/:seatId/hold` | Hold a seat for five minutes |
| `DELETE` | `/holds/:holdId` | Release a seat hold |
| `POST` | `/bookings` | Confirm a held seat |
| `GET` | `/bookings/:bookingId` | Read one booking |
| `GET` | `/bookings/upcoming` | List upcoming bookings |
| `POST` | `/bookings/:bookingId/reselect` | Change a booking's seat |

Full request and response shapes are in [the API contract](docs/group4/API-contract.md) and [OpenAPI spec](backend/src/modules/g4-booking/docs/openapi.g4.yaml). The [ER diagram](docs/group4/ER-diagram.svg) shows the booking tables and their relationships.

## Module layout

- `backend/src/modules/g4-booking/` — routes, controllers, services, repositories, database migration and integration gateways
- `frontend/src/modules/g4-booking/` — trip, seat selection and booking pages, hooks, components, translations and API client
- `data/g4_seed.json` — local sample routes, trips, seats and users
- `tests/g4-booking/` — unit tests, API app tests and optional database integration tests
- `docs/group4/` — contract, ER diagram and test report

G2 trip and G3 seat-map gateways currently use local fixture data. Swap their internals for the agreed group interfaces when those are ready.

## Team ownership

- **M1:** booking core, holds, migration and expiry job
- **M2:** search, seat status, booking limits, upcoming bookings and reselection rules
- **M3:** trip search and booking list UI
- **M4:** seat map, hold timer, confirmation and reselection UI
- **M5:** scaffold, fixtures and adapters, mocks, docs, integration, tests and merge coordination

## Before deployment

Connect the host application's JWT authentication and its real trip/seat-map integrations. Configure production environment variables, verify the database schema against the shared groups, run the full test suite, and record results in [TEST-REPORT.md](docs/group4/TEST-REPORT.md). Do not enable `LOCAL_DEMO_AUTH` outside local development.
