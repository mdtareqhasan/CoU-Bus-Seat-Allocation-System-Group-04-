const express = require('express');
const { searchTrips } = require('../controllers/tripSearch.controller');
const { getSeats } = require('../controllers/seatStatus.controller');

const router = express.Router();
router.get('/search', searchTrips);
router.get('/:tripId/seats', getSeats);

module.exports = router;
