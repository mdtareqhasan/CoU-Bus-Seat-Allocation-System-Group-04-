'use strict';

const service = require('../services/booking.service');
const { G4_ERR } = require('../constants/errorCodes');
const { userIdFromRequest } = require('./hold.controller');
const isPositiveInteger = (value) => /^\d+$/.test(String(value)) && Number(value) > 0;
const isUuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value || '');

function sendError(res, error) {
  return res.status(error.status || (error.code ? 409 : 500)).json({
    error: { code: error.code || 'G4_INTERNAL_ERROR', message: error.message || 'Request could not be completed.' },
  });
}
function requireUser(res, userId) {
  return userId == null ? res.status(401).json({ error: { code: G4_ERR.FORBIDDEN, message: 'Authentication is required.' } }) : null;
}

async function confirmBooking(req, res) {
  const userId = userIdFromRequest(req);
  const authError = requireUser(res, userId);
  if (authError) return authError;
  const { tripId, seatId, holdId } = req.body || {};
  if (!isPositiveInteger(tripId) || !isPositiveInteger(seatId) || !isUuid(holdId)) {
    return res.status(400).json({ error: { code: G4_ERR.VALIDATION_FAILED, message: 'Trip ID, seat ID and a valid hold UUID are required.' } });
  }
  try {
    const booking = await service.confirmBooking({ userId, tripId, seatId, holdId });
    return res.status(201).json({ booking });
  } catch (error) { return sendError(res, error); }
}

async function getBookingById(req, res) {
  const userId = userIdFromRequest(req);
  const authError = requireUser(res, userId);
  if (authError) return authError;
  if (!isUuid(req.params.bookingId)) {
    return res.status(400).json({ error: { code: G4_ERR.VALIDATION_FAILED, message: 'Booking ID must be a valid UUID.' } });
  }
  try {
    const booking = await service.getBookingById({ userId, bookingId: req.params.bookingId });
    return res.status(200).json({ booking });
  } catch (error) { return sendError(res, error); }
}

module.exports = { confirmBooking, getBookingById };
