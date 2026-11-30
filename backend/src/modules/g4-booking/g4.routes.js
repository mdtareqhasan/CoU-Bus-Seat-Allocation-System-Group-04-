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
// g4Router.use('/', require('./routes/hold.routes'));
// g4Router.use('/', require('./routes/booking.routes'));

module.exports = g4Router;
