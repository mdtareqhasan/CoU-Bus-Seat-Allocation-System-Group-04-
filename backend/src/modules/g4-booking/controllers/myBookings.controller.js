const { listUpcomingBookings } = require('../services/myBookings.service');

async function getUpcomingBookings(req, res, next) {
  const userId = req.user?.userId ?? req.user?.id;
  if (userId == null) return res.status(401).json({ error: { code: 'G4_FORBIDDEN', message: 'Please sign in to view your bookings.' } });
  try {
    const bookings = await listUpcomingBookings({ userId });
    return res.json({ bookings });
  } catch (error) { return next(error); }
}

module.exports = { getUpcomingBookings };
