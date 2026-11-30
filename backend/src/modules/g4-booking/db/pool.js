'use strict';

// M1-owned shared PostgreSQL pool; the scaffold has no reusable database client.
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
pool.on('error', () => console.error('Unexpected idle PostgreSQL client error.'));

module.exports = pool;
