const { confirmBooking, getBookingById } = require('../services/booking.service');
const { validateConfirmBody, validateBookingId } = require('../validators/g4.validators');

function currentUserId(req) { return req.user?.userId ?? req.user?.id; }

async function createBooking(req, res, next) {
  const parsed = validateConfirmBody(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'G4_VALIDATION_FAILED', message: parsed.error.issues[0].message } });
  const userId = currentUserId(req);
  if (userId == null) return res.status(401).json({ error: { code: 'G4_FORBIDDEN', message: 'Please sign in to confirm a booking.' } });
  try {
    const booking = await confirmBooking({ userId, ...parsed.data });
    return res.status(201).json({ booking });
  } catch (error) { return next(error); }
}

async function readBooking(req, res, next) {
  const parsed = validateBookingId(req.params);
  if (!parsed.success) return res.status(400).json({ error: { code: 'G4_VALIDATION_FAILED', message: parsed.error.issues[0].message } });
  const userId = currentUserId(req);
  if (userId == null) return res.status(401).json({ error: { code: 'G4_FORBIDDEN', message: 'Please sign in to view this booking.' } });
  try {
    const booking = await getBookingById({ userId, bookingId: parsed.data.bookingId });
    return res.json({ booking });
  } catch (error) { return next(error); }
}

module.exports = { createBooking, readBooking };
