'use strict';
// Vercel entry point: every /api/... request runs the same Express app as `npm start`.
// Pages, scripts, photos and the video are served by Vercel straight from /public.
const { createApp } = require('../server/app');
const { initDb } = require('../server/db');

const app = createApp();
let ready = null;

module.exports = async (req, res) => {
  try {
    // Connect to the database and add starting content once per server instance.
    ready ||= initDb();
    await ready;
  } catch (err) {
    ready = null;
    console.error('[startup]', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: `The website could not start: ${err.message}` }));
    return;
  }
  return app(req, res);
};
