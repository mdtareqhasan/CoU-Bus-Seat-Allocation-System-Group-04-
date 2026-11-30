const { searchBookableTrips } = require('../services/tripSearch.service');
const { validateSearchQuery } = require('../validators/g4.validators');

async function searchTrips(req, res, next) {
  if (req.user?.userId == null && req.user?.id == null) {
    return res.status(401).json({ error: { code: 'G4_FORBIDDEN', message: 'Please sign in to search trips.' } });
  }
  const parsed = validateSearchQuery(req.query);
  if (!parsed.success) return res.status(400).json({ error: { code: 'G4_VALIDATION_FAILED', message: parsed.error.issues[0].message } });
  try {
    const trips = await searchBookableTrips(parsed.data);
    return res.json({ trips });
  } catch (error) { return next(error); }
}

module.exports = { searchTrips };
