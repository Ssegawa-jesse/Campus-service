'use strict';
const config = require('../config');
const { createJsonStore } = require('./jsonStore');
const { createPgStore } = require('./pgStore');
const { seed } = require('./seed');

if (config.onVercel && !config.databaseUrl) {
  throw new Error('On Vercel the website needs a Supabase/PostgreSQL database. Add DATABASE_URL in Vercel > Settings > Environment Variables. See VERCEL.md.');
}
const db = config.databaseUrl ? createPgStore(config.databaseUrl) : createJsonStore(config.dataFile);

async function initDb() {
  await db.init();
  await seed(db);
  console.log(`[db] using ${db.kind} store`);
}

module.exports = { db, initDb };
