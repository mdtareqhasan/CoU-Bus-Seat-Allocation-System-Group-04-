require('dotenv').config();

const fs = require('node:fs/promises');
const path = require('node:path');
const pool = require('../src/modules/g4-booking/db/pool');

async function run() {
  const moduleRoot = path.resolve(__dirname, '../src/modules/g4-booking');
  const migration = await fs.readFile(path.join(moduleRoot, 'db/migrations/004_g4_bookings_holds.sql'), 'utf8');
  const seed = await fs.readFile(path.join(moduleRoot, 'db/seeds/g4_seed.sql'), 'utf8');
  await pool.query(migration);
  await pool.query(seed);
  console.log('G4 database tables and local fixture tables are ready.');
}

run().catch((error) => {
  console.error('Could not initialize the G4 database:', error.message);
  process.exitCode = 1;
}).finally(async () => {
  await pool.end();
});
