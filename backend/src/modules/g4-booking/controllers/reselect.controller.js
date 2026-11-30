const { reselectSeat } = require('../services/reselect.service');
const { validateBookingId, validateReselectBody } = require('../validators/g4.validators');

async function reselect(req, res, next) {
  const params = validateBookingId(req.params);
  const body = validateReselectBody(req.body);
  if (!params.success || !body.success) {
    const issue = (!params.success ? params.error : body.error).issues[0];
    return res.status(400).json({ error: { code: 'G4_VALIDATION_FAILED', message: issue.message } });
  }
  const userId = req.user?.userId ?? req.user?.id;
  if (userId == null) return res.status(401).json({ error: { code: 'G4_FORBIDDEN', message: 'Please sign in to change your seat.' } });
  try {
    const booking = await reselectSeat({ userId, bookingId: params.data.bookingId, ...body.data });
    return res.json({ booking });
  } catch (error) {
    const statusByCode = {
      G4_FORBIDDEN: 403,
      G4_BOOKING_NOT_FOUND: 404,
      G4_HOLD_NOT_FOUND: 404,
      G4_VALIDATION_FAILED: 400,
      G4_SEAT_NOT_AVAILABLE: 409,
      G4_SEAT_HELD_BY_OTHER: 409,
      G4_HOLD_EXPIRED: 409,
      G4_BOOKING_WINDOW_CLOSED: 409,
      G4_TRIP_NOT_BOOKABLE: 409,
    };
    const status = statusByCode[error.code];
    if (status) return res.status(status).json({ error: { code: error.code, message: error.message } });
    return next(error);
  }
}

module.exports = { reselect };
