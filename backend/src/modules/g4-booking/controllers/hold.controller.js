const { createHold, releaseHold } = require('../services/hold.service');
const { validateHoldParams } = require('../validators/g4.validators');

function currentUserId(req) { return req.user?.userId ?? req.user?.id; }

async function holdSeat(req, res, next) {
  const parsed = validateHoldParams(req.params);
  if (!parsed.success) return res.status(400).json({ error: { code: 'G4_VALIDATION_FAILED', message: parsed.error.issues[0].message } });
  const userId = currentUserId(req);
  if (userId == null) return res.status(401).json({ error: { code: 'G4_FORBIDDEN', message: 'Please sign in to hold a seat.' } });
  try {
    const hold = await createHold({ userId, ...parsed.data });
    return res.status(201).json({ ...hold, serverTime: new Date().toISOString() });
  } catch (error) { return next(error); }
}

async function releaseSeatHold(req, res, next) {
  const holdId = req.params.holdId;
  const userId = currentUserId(req);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(holdId || '')) {
    return res.status(400).json({ error: { code: 'G4_VALIDATION_FAILED', message: 'Hold ID must be a valid UUID.' } });
  }
  if (userId == null) return res.status(401).json({ error: { code: 'G4_FORBIDDEN', message: 'Please sign in to release this hold.' } });
  try {
    await releaseHold({ userId, holdId });
    return res.status(204).end();
  } catch (error) { return next(error); }
}

module.exports = { holdSeat, releaseSeatHold };
