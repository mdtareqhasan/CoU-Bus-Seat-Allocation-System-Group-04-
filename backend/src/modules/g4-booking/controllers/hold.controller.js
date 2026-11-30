'use strict';

const service = require('../services/hold.service');
const { G4_ERR } = require('../constants/errorCodes');

function userIdFromRequest(req) {
  return req.user?.userId ?? req.user?.id ?? req.user?.sub ?? req.auth?.userId ?? null;
}
const positiveInteger = (value) => /^\d+$/.test(String(value)) && Number(value) > 0;
function sendError(res, error) {
  const code = error.code || 'G4_INTERNAL_ERROR';
  return res.status(error.status || (error.code ? 409 : 500)).json({ error: { code, message: error.message || 'Request could not be completed.' } });
}

async function createHold(req, res) {
  const userId = userIdFromRequest(req);
  if (userId == null) return res.status(401).json({ error: { code: G4_ERR.FORBIDDEN, message: 'Authentication is required.' } });
  const { tripId, seatId } = req.params;
  if (!positiveInteger(tripId) || !positiveInteger(seatId)) {
    return res.status(400).json({ error: { code: G4_ERR.VALIDATION_FAILED, message: 'Trip and seat IDs must be positive integers.' } });
  }
  try {
    const hold = await service.createHold({ userId, tripId, seatId });
    return res.status(201).json(hold);
  } catch (error) { return sendError(res, error); }
}

async function releaseHold(req, res) {
  const userId = userIdFromRequest(req);
  if (userId == null) return res.status(401).json({ error: { code: G4_ERR.FORBIDDEN, message: 'Authentication is required.' } });
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.holdId || '')) {
    return res.status(400).json({ error: { code: G4_ERR.VALIDATION_FAILED, message: 'Hold ID must be a valid UUID.' } });
  }
  try {
    await service.releaseHold({ userId, holdId: req.params.holdId });
    return res.status(204).end();
  } catch (error) { return sendError(res, error); }
}

module.exports = { createHold, releaseHold, userIdFromRequest };
