require('dotenv').config();

const { spawnSync } = require('node:child_process');
const path = require('node:path');

if (!process.env.DATABASE_URL) {
  throw new Error('Set DATABASE_URL in .env before running PostgreSQL tests.');
}

const databaseUrl = new URL(process.env.DATABASE_URL);
const host = databaseUrl.hostname.replace(/^\[|\]$/g, '').toLowerCase();
const sourceDatabase = decodeURIComponent(databaseUrl.pathname.replace(/^\/+/, ''));
if (!['localhost', '127.0.0.1', '::1'].includes(host) || sourceDatabase !== 'cou_seat_allocation') {
  throw new Error('The PostgreSQL test helper only derives cou_seat_allocation_test from the local demo database URL.');
}

databaseUrl.pathname = `/${sourceDatabase}_test`;
const env = {
  ...process.env,
  G4_TEST_DATABASE_URL: databaseUrl.toString(),
  G4_ALLOW_TEST_DB_RESET: 'YES',
};
const jestPath = path.resolve(__dirname, '../../node_modules/jest/bin/jest.js');
const result = spawnSync(process.execPath, [jestPath, '--runInBand', '--runTestsByPath', 'tests/g4-booking/m2/postgres.integration.test.js'], {
  cwd: path.resolve(__dirname, '../..'),
  env,
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
