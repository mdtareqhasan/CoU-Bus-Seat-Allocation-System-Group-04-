require('dotenv').config();

const { createApp } = require('./app');
const pool = require('./modules/g4-booking/db/pool');
const { startHoldExpiryJob, stopHoldExpiryJob } = require('./modules/g4-booking/jobs/holdExpiry.job');

const port = Number(process.env.PORT || 3000);
const server = createApp().listen(port, () => {
  startHoldExpiryJob();
  console.log(`G4 API listening at http://localhost:${port}/api/g4`);
  console.log(`Swagger UI: http://localhost:${port}/api/g4/docs`);
});

async function shutdown() {
  stopHoldExpiryJob();
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
