const { randomInt } = require('node:crypto');
const pool = require('../db/pool');
function queryable(client) { return client || pool; }

async function insertBooking({ bookingRef, tripId, seatId, userId }, client) {
  const { rows } = await queryable(client).query(`INSERT INTO bookings (booking_ref, trip_id, seat_id, user_id, status) VALUES ($1, $2, $3, $4, 'CONFIRMED') RETURNING booking_id AS "bookingId", booking_ref AS "bookingRef", trip_id AS "tripId", seat_id AS "seatId", user_id AS "userId", status, created_at AS "createdAt", updated_at AS "updatedAt"`, [bookingRef, tripId, seatId, userId]);
  return rows[0];
}
async function findBookingById(bookingId, client) {
  const { rows } = await queryable(client).query(`SELECT booking_id AS "bookingId", booking_ref AS "bookingRef", trip_id AS "tripId", seat_id AS "seatId", user_id AS "userId", status, created_at AS "createdAt", updated_at AS "updatedAt" FROM bookings WHERE booking_id = $1`, [bookingId]);
  return rows[0] || null;
}
async function lockBookingById(bookingId, client) {
  if (!client) throw new Error('A transaction client is required to lock a booking.');
  const { rows } = await client.query(`SELECT booking_id AS "bookingId", booking_ref AS "bookingRef", trip_id AS "tripId", seat_id AS "seatId", user_id AS "userId", status, created_at AS "createdAt", updated_at AS "updatedAt" FROM bookings WHERE booking_id = $1 FOR UPDATE`, [bookingId]);
  return rows[0] || null;
}
async function findConfirmedBookingsByTrip(tripId, client) {
  const { rows } = await queryable(client).query(`SELECT booking_id AS "bookingId", trip_id AS "tripId", seat_id AS "seatId", user_id AS "userId", status FROM bookings WHERE trip_id = $1 AND status IN ('CONFIRMED', 'BOARDED')`, [tripId]);
  return rows;
}
async function findActiveBookingsByUser(userId, client) {
  const { rows } = await queryable(client).query(`SELECT booking_id AS "bookingId", booking_ref AS "bookingRef", trip_id AS "tripId", seat_id AS "seatId", user_id AS "userId", status, created_at AS "createdAt", updated_at AS "updatedAt" FROM bookings WHERE user_id = $1 AND status = 'CONFIRMED'`, [userId]);
  return rows;
}
async function updateBookingStatus(bookingId, status, client) {
  const { rows } = await queryable(client).query(`UPDATE bookings SET status = $2, updated_at = now() WHERE booking_id = $1 RETURNING booking_id AS "bookingId", booking_ref AS "bookingRef", trip_id AS "tripId", seat_id AS "seatId", user_id AS "userId", status, created_at AS "createdAt", updated_at AS "updatedAt"`, [bookingId, status]);
  return rows[0] || null;
}
async function updateBookingSeat(bookingId, seatId, client) {
  const { rows } = await queryable(client).query(`UPDATE bookings SET seat_id = $2, updated_at = now() WHERE booking_id = $1 AND status = 'CONFIRMED' RETURNING booking_id AS "bookingId", booking_ref AS "bookingRef", trip_id AS "tripId", seat_id AS "seatId", user_id AS "userId", status, created_at AS "createdAt", updated_at AS "updatedAt"`, [bookingId, seatId]);
  return rows[0] || null;
}
async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}
function generateBookingRef() {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let suffix = '';
  for (let index = 0; index < 6; index += 1) suffix += alphabet[randomInt(alphabet.length)];
  return 'CB-' + suffix;
}
module.exports = { insertBooking, findBookingById, lockBookingById, findConfirmedBookingsByTrip, findActiveBookingsByUser, updateBookingStatus, updateBookingSeat, withTransaction, generateBookingRef };
