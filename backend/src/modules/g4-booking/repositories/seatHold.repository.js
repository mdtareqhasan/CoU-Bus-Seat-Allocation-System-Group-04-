const pool = require('../db/pool');
function queryable(client) { return client || pool; }
async function insertHold({ tripId, seatId, userId, expiresAt }, client) {
  const { rows } = await queryable(client).query(`INSERT INTO seat_holds (trip_id, seat_id, user_id, status, expires_at) VALUES ($1, $2, $3, 'ACTIVE', $4) RETURNING hold_id AS "holdId", trip_id AS "tripId", seat_id AS "seatId", user_id AS "userId", status, expires_at AS "expiresAt", created_at AS "createdAt"`, [tripId, seatId, userId, expiresAt]);
  return rows[0];
}
async function findActiveHoldBySeat(tripId, seatId, client) {
  const { rows } = await queryable(client).query(`SELECT hold_id AS "holdId", trip_id AS "tripId", seat_id AS "seatId", user_id AS "userId", status, expires_at AS "expiresAt" FROM seat_holds WHERE trip_id = $1 AND seat_id = $2 AND status = 'ACTIVE' AND expires_at > now() ORDER BY created_at DESC LIMIT 1`, [tripId, seatId]);
  return rows[0] || null;
}
async function findHoldById(holdId, client) {
  const lock = client ? ' FOR UPDATE' : '';
  const { rows } = await queryable(client).query(`SELECT hold_id AS "holdId", trip_id AS "tripId", seat_id AS "seatId", user_id AS "userId", status, expires_at AS "expiresAt" FROM seat_holds WHERE hold_id = $1${lock}`, [holdId]);
  return rows[0] || null;
}
async function findActiveHoldsByTrip(tripId, client) {
  const { rows } = await queryable(client).query(`SELECT hold_id AS "holdId", trip_id AS "tripId", seat_id AS "seatId", user_id AS "userId", status, expires_at AS "expiresAt" FROM seat_holds WHERE trip_id = $1 AND status = 'ACTIVE' AND expires_at > now()`, [tripId]);
  return rows;
}
async function markHoldStatus(holdId, status, client) {
  const { rows } = await queryable(client).query(`UPDATE seat_holds SET status = $2 WHERE hold_id = $1 RETURNING hold_id AS "holdId", trip_id AS "tripId", seat_id AS "seatId", user_id AS "userId", status, expires_at AS "expiresAt"`, [holdId, status]);
  return rows[0] || null;
}
async function expireOverdueHolds(nowTs = new Date(), client) {
  const result = await queryable(client).query('UPDATE seat_holds SET status = $1 WHERE status = $2 AND expires_at <= $3', ['EXPIRED', 'ACTIVE', nowTs]);
  return result.rowCount;
}
module.exports = { insertHold, findActiveHoldBySeat, findHoldById, findActiveHoldsByTrip, markHoldStatus, expireOverdueHolds };
