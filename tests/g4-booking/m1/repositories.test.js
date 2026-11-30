'use strict';

describe('M1 hold repository expiry query', () => {
  afterEach(() => { jest.resetModules(); jest.dontMock('../../../backend/src/modules/g4-booking/db/pool'); });

  test('expires only overdue ACTIVE holds using parameterized values', async () => {
    const pool = { query: jest.fn().mockResolvedValue({ rowCount: 2 }) };
    jest.doMock('../../../backend/src/modules/g4-booking/db/pool', () => pool);
    const repository = require('../../../backend/src/modules/g4-booking/repositories/seatHold.repository');
    const timestamp = new Date('2026-11-30T10:00:00.000Z');
    await expect(repository.expireOverdueHolds(timestamp)).resolves.toBe(2);
    expect(pool.query).toHaveBeenCalledWith(expect.stringContaining('status = $2 AND expires_at <= $3'), ['EXPIRED', 'ACTIVE', timestamp]);
  });
});
