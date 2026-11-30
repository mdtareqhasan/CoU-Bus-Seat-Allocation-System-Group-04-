'use strict';

const pool = require('../db/pool');
const { HOLD_STATUS } = require('../constants/statuses');
const executor = (client) => client || pool;
const mapHold = (row) => row && ({ holdId: row.hold_id, tripId: row.trip_id, seatId: row.seat_id, userId: row.user_id, status: row.status, expiresAt: row.expires_at, createdAt: row.created_at });

async function insertHold({ tripId, seatId, userId, expiresAt }, client) {
  const { rows } = await executor(client).query(
    `INSERT INTO seat_holds (trip_id, seat_id, user_id, expires_at)
     VALUES ($1, $2, $3, $4) RETURNING *`, [tripId, seatId, userId, expiresAt]);
  return mapHold(rows[0]);
}
async function findActiveHoldBySeat(tripId, seatId, client) {
  const { rows } = await executor(client).query(
    `SELECT * FROM seat_holds WHERE trip_id = $1 AND seat_id = $2 AND status = $3
     AND expires_at > now() ORDER BY created_at DESC LIMIT 1`, [tripId, seatId, HOLD_STATUS.ACTIVE]);
  return mapHold(rows[0]);
}
async function findHoldById(holdId, client) {
  const { rows } = await executor(client).query('SELECT * FROM seat_holds WHERE hold_id = $1', [holdId]);
  return mapHold(rows[0]);
}
async function findHoldByIdForUpdate(holdId, client) {
  const { rows } = await executor(client).query('SELECT * FROM seat_holds WHERE hold_id = $1 FOR UPDATE', [holdId]);
  return mapHold(rows[0]);
}
async function findActiveHoldsByTrip(tripId, client) {
  const { rows } = await executor(client).query(
    'SELECT * FROM seat_holds WHERE trip_id = $1 AND status = $2 AND expires_at > now()', [tripId, HOLD_STATUS.ACTIVE]);
  return rows.map(mapHold);
}
async function markHoldStatus(holdId, status, client) {
  const { rows } = await executor(client).query(
    'UPDATE seat_holds SET status = $2 WHERE hold_id = $1 RETURNING *', [holdId, status]);
  return mapHold(rows[0]);
}
async function expireOverdueHolds(nowTs = new Date(), client) {
  const { rowCount } = await executor(client).query(
    'UPDATE seat_holds SET status = $1 WHERE status = $2 AND expires_at <= $3',
    [HOLD_STATUS.EXPIRED, HOLD_STATUS.ACTIVE, nowTs]);
  return rowCount || 0;
}

module.exports = { insertHold, findActiveHoldBySeat, findHoldById, findHoldByIdForUpdate, findActiveHoldsByTrip, markHoldStatus, expireOverdueHolds };
