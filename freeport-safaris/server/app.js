'use strict';
const path = require('path');
const express = require('express');
const multer = require('multer');
const { ValidationError } = require('./validate');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' });
    next();
  });

  app.use(require('./routes/seo')); // /robots.txt and /sitemap.xml for Google
  app.use('/api/admin', require('./routes/admin'));
  app.use('/api', require('./routes/public'));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  const pub = path.join(__dirname, '..', 'public');
  // Express treats '/admin' and '/admin/' as the same route, so check the raw URL.
  app.get('/admin', (req, res, next) => {
    if (req.originalUrl.split('?')[0] === '/admin') return res.redirect(301, '/admin/');
    next();
  });
  app.get('/admin/login', (req, res) => res.sendFile(path.join(pub, 'admin-login.html')));
  // Pages, scripts and styles are re-checked on every visit so updates show straight away;
  // photos and videos can be cached for a day.
  app.use(express.static(pub, {
    extensions: ['html'],
    setHeaders(res, file) {
      res.setHeader('Cache-Control', /\.(jpe?g|png|webp|gif|svg|avif|mp4|webm|woff2?)$/i.test(file) ? 'public, max-age=86400' : 'no-cache');
    },
  }));
  app.use((req, res) => res.status(404).sendFile(path.join(pub, '404.html')));

  // Express 5 forwards errors thrown in async handlers here.
  app.use((err, req, res, next) => {
    if (err instanceof ValidationError || err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request body.' });
    console.error('[error]', err);
    res.status(500).json({ error: 'Something went wrong. Please try again or contact us on WhatsApp.' });
  });
  return app;
}

module.exports = { createApp };
