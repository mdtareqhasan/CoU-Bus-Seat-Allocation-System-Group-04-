'use strict';

const { randomInt } = require('node:crypto');
const pool = require('../db/pool');
const { BOOKING_STATUS } = require('../constants/statuses');
const { BOOKING_REF_PREFIX } = require('../config/bookingConfig');
const executor = (client) => client || pool;
const mapBooking = (row) => row && ({ bookingId: row.booking_id, bookingRef: row.booking_ref, tripId: row.trip_id, seatId: row.seat_id, userId: row.user_id, status: row.status, createdAt: row.created_at, updatedAt: row.updated_at });
const REF_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function generateBookingRef() {
  let suffix = '';
  for (let i = 0; i < 6; i += 1) suffix += REF_ALPHABET[randomInt(REF_ALPHABET.length)];
  return `${BOOKING_REF_PREFIX}${suffix}`;
}

async function insertBooking({ bookingRef, tripId, seatId, userId }, client) {
  const db = executor(client);
  let ref = bookingRef || generateBookingRef();
  const savepoint = Boolean(client);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    if (savepoint) await db.query('SAVEPOINT m1_booking_ref_insert');
    try {
      const { rows } = await db.query(
        `INSERT INTO bookings (booking_ref, trip_id, seat_id, user_id)
         VALUES ($1, $2, $3, $4) RETURNING *`, [ref, tripId, seatId, userId]);
      if (savepoint) await db.query('RELEASE SAVEPOINT m1_booking_ref_insert');
      return mapBooking(rows[0]);
    } catch (error) {
      const refCollision = error.code === '23505' && /booking_ref/i.test(error.constraint || '');
      if (!refCollision || attempt === 4) throw error;
      if (savepoint) {
        await db.query('ROLLBACK TO SAVEPOINT m1_booking_ref_insert');
        await db.query('RELEASE SAVEPOINT m1_booking_ref_insert');
      }
      ref = generateBookingRef();
    }
  }
  throw new Error('Could not allocate a unique booking reference.');
}
async function findBookingById(bookingId, client) {
  const { rows } = await executor(client).query('SELECT * FROM bookings WHERE booking_id = $1', [bookingId]);
  return mapBooking(rows[0]);
}
async function findConfirmedBookingsByTrip(tripId, client) {
  const { rows } = await executor(client).query(
    'SELECT * FROM bookings WHERE trip_id = $1 AND status IN ($2, $3)',
    [tripId, BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.BOARDED]);
  return rows.map(mapBooking);
}
async function findActiveBookingsByUser(userId, client) {
  const { rows } = await executor(client).query(
    'SELECT * FROM bookings WHERE user_id = $1 AND status IN ($2, $3)',
    [userId, BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.BOARDED]);
  return rows.map(mapBooking);
}
async function updateBookingStatus(bookingId, status, client) {
  const { rows } = await executor(client).query(
    'UPDATE bookings SET status = $2, updated_at = now() WHERE booking_id = $1 RETURNING *', [bookingId, status]);
  return mapBooking(rows[0]);
}

module.exports = { insertBooking, findBookingById, findConfirmedBookingsByTrip, findActiveBookingsByUser, updateBookingStatus, generateBookingRef };
