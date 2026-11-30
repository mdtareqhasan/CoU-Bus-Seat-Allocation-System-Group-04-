const express = require('express');
const { holdSeat, releaseSeatHold } = require('../controllers/hold.controller');

const router = express.Router();
router.post('/trips/:tripId/seats/:seatId/hold', holdSeat);
router.delete('/holds/:holdId', releaseSeatHold);

module.exports = router;
