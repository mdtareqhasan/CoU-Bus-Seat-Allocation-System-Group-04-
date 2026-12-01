# Group 4 test report

Status: local application is wired and the available checks have been run.

## Required before merge

- [x] Search API service filtering and remaining counts have unit coverage.
- [x] Seat map status mapping has unit coverage for all four statuses.
- [x] Hold and booking service tests cover expected flows, ownership and expiration handling.
- [x] Booking limit and reselection service logic have unit coverage.
- [x] Concurrent seat confirmation behavior has a service-level unit test.
- [x] Hold expiry job has fake-timer coverage.
- [x] React Testing Library covers SeatMap, HoldTimer and SearchForm.
- [x] API docs validate and Swagger UI route responds in the app test.
- [ ] Replace G2/G3 fixture gateways with the final agreed interfaces.
- [x] Local PostgreSQL integration suite passed against a dedicated `*_test` database.
- [ ] Full CI run and merge commit recorded.

## Run record

| Date | Command / environment | Result | Commit |
|---|---|---|---|
| 2026-12-01 | `npm.cmd test` | 10 suites passed, 1 PostgreSQL suite skipped; 57 passed, 5 skipped | Local workspace |
| 2026-12-01 | `npm.cmd run docs:validate` | OpenAPI spec valid | Local workspace |
| 2026-12-01 | `npm.cmd run build` | Vite production build succeeded | Local workspace |
| 2026-12-01 | `npm.cmd run test:postgres` | 5 PostgreSQL integration tests passed on `cou_seat_allocation_test` | Local Docker database |
| 2026-12-01 | API smoke check | Health 200, 6 trips, 40 seats, all four statuses, Swagger 200 | Local API + PostgreSQL |
| 2026-12-01 | `npm.cmd run dev` smoke check | Vite page 200 and backend health `ok` | Local development servers |
