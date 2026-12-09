const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config');
const db = require('./db');
const { notFound, errorHandler } = require('./middleware/errors');

function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          // The portal posts the login form to the MikroTik router (any http address on the LAN).
          'form-action': ["'self'", 'http:', 'https:'],
          'upgrade-insecure-requests': null,
        },
      },
    }),
  );
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin) || config.corsOrigins.includes('*')),
    }),
  );
  app.use(express.json({ limit: '200kb' }));

  app.get('/api/health', async (_req, res) => {
    await db.query('SELECT 1');
    res.json({ ok: true, service: 'jessix-wifi', time: new Date().toISOString() });
  });

  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/portal', require('./routes/portal'));
  app.use('/api/payments', require('./routes/payments'));
  app.use('/api/admin', require('./routes/admin'));
  app.use('/api/vendor', require('./routes/vendor'));
  app.use('/api', notFound);

  // Customer portal (plain HTML/CSS/JS)
  app.use('/portal', express.static(path.join(__dirname, '..', '..', 'portal')));

  // React dashboard, once built with "npm run build" in /dashboard
  const dashboardDist = path.join(__dirname, '..', '..', 'dashboard', 'dist');
  if (fs.existsSync(dashboardDist)) {
    app.use('/dashboard', express.static(dashboardDist));
    app.get(/^\/dashboard(\/.*)?$/, (_req, res) => res.sendFile(path.join(dashboardDist, 'index.html')));
  }

  app.get('/', (_req, res) => res.redirect('/portal/'));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
