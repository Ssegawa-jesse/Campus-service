'use strict';
const config = require('./config');
const { initDb } = require('./db');
const { createApp } = require('./app');
const { mailStatus } = require('./services/mailer');
const { storageMode } = require('./services/storage');
const { assistantMode } = require('./services/assistant');

initDb().then(() => {
  createApp().listen(config.port, async () => {
    const mail = await mailStatus();
    console.log(`Freeport Safaris running at ${config.siteUrl}`);
    console.log(`  Admin dashboard: ${config.siteUrl}/admin`);
    console.log(`  email: ${mail.mode === 'console' ? 'NOT SET UP - open Dashboard > Email settings so clients receive emails' : `${mail.mode} (${mail.user || mail.from})`}`);
    console.log(`  images: ${storageMode} | Freeport AI: ${assistantMode}`);
  });
}).catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
