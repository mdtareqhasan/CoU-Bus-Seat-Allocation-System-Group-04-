const express = require('express');
const { getUpcomingBookings } = require('../controllers/myBookings.controller');
const { reselect } = require('../controllers/reselect.controller');

const router = express.Router();
router.get('/upcoming', getUpcomingBookings);
router.post('/:bookingId/reselect', reselect);

module.exports = router;
