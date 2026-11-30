'use strict';

const express = require('express');
const controller = require('../controllers/hold.controller');
const router = express.Router();

router.post('/trips/:tripId/seats/:seatId/hold', controller.createHold);
router.delete('/holds/:holdId', controller.releaseHold);

module.exports = router;
