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
  } catch (error) { return next(error); }
}

module.exports = { reselect };
