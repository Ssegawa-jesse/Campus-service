const { Pool, types } = require('pg');
const config = require('./config');

// Return bigint / numeric columns as JS numbers (amounts here are small enough).
types.setTypeParser(20, (v) => (v === null ? null : Number(v)));
types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));

const pool = new Pool({ connectionString: config.databaseUrl, max: 10 });

pool.on('error', (err) => console.error('[db] idle client error', err.message));

/** Run a query on the pool, or on a transaction client when one is given. */
function query(text, params, client) {
  return (client || pool).query(text, params);
}

async function one(text, params, client) {
  const { rows } = await query(text, params, client);
  return rows[0] || null;
}

async function many(text, params, client) {
  const { rows } = await query(text, params, client);
  return rows;
}

/** Run fn(client) inside BEGIN / COMMIT, rolling back if it throws. */
async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, one, many, transaction };
