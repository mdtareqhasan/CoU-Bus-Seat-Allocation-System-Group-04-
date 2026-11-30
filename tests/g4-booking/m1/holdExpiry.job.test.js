'use strict';

const job = require('../../../backend/src/modules/g4-booking/jobs/holdExpiry.job');

describe('hold expiry job', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => { job.stopHoldExpiryJob(); jest.useRealTimers(); });

  test('starts one 30-second sweep that calls the expiration service', async () => {
    const service = { releaseOverdueHolds: jest.fn().mockResolvedValue(3) };
    job.startHoldExpiryJob({ holdService: service });
    expect(jest.getTimerCount()).toBe(1);
    await jest.advanceTimersByTimeAsync(30_000);
    expect(service.releaseOverdueHolds).toHaveBeenCalledTimes(1);
  });

  test('prevents duplicate starts and stops cleanly', () => {
    const service = { releaseOverdueHolds: jest.fn() };
    const first = job.startHoldExpiryJob({ holdService: service });
    const second = job.startHoldExpiryJob({ holdService: { releaseOverdueHolds: jest.fn() } });
    expect(second).toBe(first);
    expect(jest.getTimerCount()).toBe(1);
    job.stopHoldExpiryJob();
    expect(jest.getTimerCount()).toBe(0);
  });

  test('handles sweep errors without throwing from the timer callback', async () => {
    const reportError = jest.fn();
    job.startHoldExpiryJob({ holdService: { releaseOverdueHolds: jest.fn().mockRejectedValue(new Error('db down')) }, onError: reportError });
    await jest.advanceTimersByTimeAsync(30_000);
    expect(reportError).toHaveBeenCalledTimes(1);
  });
});
