'use strict';
const config = require('./config');
const { initDb } = require('./db');
const { createApp } = require('./app');
const { mailMode } = require('./services/mailer');
const { storageMode } = require('./services/storage');
const { assistantMode } = require('./services/assistant');

initDb().then(() => {
  createApp().listen(config.port, () => {
    console.log(`Freeport Safaris running at ${config.siteUrl} (port ${config.port})`);
    console.log(`  email: ${mailMode} | images: ${storageMode} | Freeport AI: ${assistantMode}`);
  });
}).catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
