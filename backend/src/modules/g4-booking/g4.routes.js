const express = require('express');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yaml');
const fs = require('node:fs');
const path = require('node:path');

const g4Router = express.Router();
const openApiPath = path.join(__dirname, 'docs', 'openapi.g4.yaml');
const openApiDocument = YAML.parse(fs.readFileSync(openApiPath, 'utf8'));
g4Router.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));
g4Router.use('/trips', require('./routes/search.routes'));
g4Router.use('/bookings', require('./routes/myBookings.routes'));
g4Router.use('/', require('./routes/hold.routes'));
g4Router.use('/bookings', require('./routes/booking.routes'));
g4Router.use((error, _req, res, _next) => {
  const statusByCode = {
    G4_FORBIDDEN: 403,
    G4_VALIDATION_FAILED: 400,
    G4_BOOKING_NOT_FOUND: 404,
    G4_HOLD_NOT_FOUND: 404,
    G4_SEAT_NOT_AVAILABLE: 409,
    G4_SEAT_HELD_BY_OTHER: 409,
    G4_HOLD_EXPIRED: 409,
    G4_BOOKING_LIMIT_REACHED: 409,
    G4_BOOKING_WINDOW_CLOSED: 409,
    G4_TRIP_NOT_BOOKABLE: 409,
    G4_INTEGRATION_UNAVAILABLE: 503,
  };
  const code = error.code || 'G4_INTERNAL_ERROR';
  const status = error.status || statusByCode[code] || 500;
  const message = status === 500 ? 'Something went wrong. Please try again.' : error.message;
  return res.status(status).json({ error: { code, message } });
});

module.exports = g4Router;
