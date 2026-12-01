const express = require('express');
const cors = require('cors');
const { g4Router } = require('./modules/g4-booking');

function createApp() {
  const app = express();
  app.use(cors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173', credentials: true }));
  app.use(express.json());
  app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'cou-seat-allocation-g4' }));

  // Local demo identity only. In the full university application, mount the
  // existing JWT middleware before this router and remove the local bypass.
  if (process.env.LOCAL_DEMO_AUTH === 'true') {
    const demoUserId = Number(process.env.LOCAL_DEMO_USER_ID || 1001);
    app.use('/api/g4', (req, _res, next) => {
      req.user = { userId: demoUserId };
      next();
    });
  }

  app.use('/api/g4', g4Router);
  app.use((error, _req, res, _next) => {
    console.error('[api]', error);
    res.status(error.status || 500).json({
      error: {
        code: error.code || 'G4_INTERNAL_ERROR',
        message: error.status && error.status < 500 ? error.message : 'Something went wrong. Please try again.',
      },
    });
  });
  return app;
}

module.exports = { createApp };
