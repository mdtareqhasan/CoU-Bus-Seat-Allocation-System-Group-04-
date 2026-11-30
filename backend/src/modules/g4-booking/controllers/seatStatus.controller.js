const { getTripSeatMap } = require('../services/seatStatus.service');
const { validateTripId } = require('../validators/g4.validators');

async function getSeats(req, res, next) {
  const parsed = validateTripId(req.params);
  if (!parsed.success) return res.status(400).json({ error: { code: 'G4_VALIDATION_FAILED', message: parsed.error.issues[0].message } });
  const userId = req.user?.userId ?? req.user?.id;
  if (userId == null) return res.status(401).json({ error: { code: 'G4_FORBIDDEN', message: 'Please sign in to view seat availability.' } });
  try {
    const seatMap = await getTripSeatMap({ tripId: parsed.data.tripId, userId });
    return res.json(seatMap);
  } catch (error) { return next(error); }
}

module.exports = { getSeats };
