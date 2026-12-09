/** Create all tables (FreeRADIUS + Jessix WiFi). Safe to run again. */
const fs = require('fs');
const path = require('path');
const db = require('../src/db');

async function migrate() {
  for (const file of ['radius_schema.sql', 'schema.sql']) {
    const sql = fs.readFileSync(path.join(__dirname, '..', 'db', file), 'utf8');
    await db.query(sql);
    console.log(`[migrate] applied ${file}`);
  }
}

if (require.main === module) {
  migrate()
    .then(() => db.pool.end())
    .catch((err) => {
      console.error('[migrate] failed:', err.message);
      process.exit(1);
    });
}

module.exports = { migrate };
