'use strict';

const express = require('express');
const controller = require('../controllers/booking.controller');
const router = express.Router();

router.post('/bookings', controller.confirmBooking);
// M5 must mount/register /bookings/upcoming before a generic /bookings/:bookingId route.
router.get('/bookings/:bookingId', controller.getBookingById);

module.exports = router;
