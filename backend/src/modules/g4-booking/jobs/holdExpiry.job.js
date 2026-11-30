'use strict';

const { HOLD_SWEEP_INTERVAL_SECONDS } = require('../config/bookingConfig');
const holdService = require('../services/hold.service');

let timer = null;

function startHoldExpiryJob(options = {}) {
  if (timer) return timer;
  const service = options.holdService || holdService;
  const reportError = options.onError || (() => console.error('Hold expiry sweep failed.'));
  const setTimer = options.setInterval || setInterval;
  timer = setTimer(() => {
    Promise.resolve(service.releaseOverdueHolds()).catch(() => reportError());
  }, HOLD_SWEEP_INTERVAL_SECONDS * 1000);
  if (timer && typeof timer.unref === 'function') timer.unref();
  return timer;
}

function stopHoldExpiryJob(options = {}) {
  if (!timer) return;
  (options.clearInterval || clearInterval)(timer);
  timer = null;
}

module.exports = { startHoldExpiryJob, stopHoldExpiryJob };
