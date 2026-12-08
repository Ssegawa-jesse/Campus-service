'use strict';
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const list = (v, d) => (v || d).split(',').map((s) => s.trim()).filter(Boolean);
const isProd = process.env.NODE_ENV === 'production';
const onVercel = Boolean(process.env.VERCEL);

const config = {
  isProd,
  onVercel,
  port: Number(process.env.PORT) || 3000,
  // On Vercel the address is known automatically; SITE_URL (your own domain) wins when set.
  siteUrl: (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : `http://localhost:${Number(process.env.PORT) || 3000}`)).replace(/\/$/, ''),

  company: {
    name: 'Freeport Safaris East African Ltd',
    shortName: 'Freeport Safaris',
    ceo: 'Gebukoba Brian',
    manager: 'Ssegawa Jesse',
    emails: ['brianlezen@gmail.com', 'ssegawajesse@gmail.com'],
    phones: ['+256 784 857562', '+256 741 141433'],
    whatsapp: ['256784857562', '256741141433'],
    location: 'Kampala, Uganda',
  },

  // Who receives booking alerts, comments, reviews and contact messages.
  adminEmails: list(process.env.ADMIN_EMAILS, 'brianlezen@gmail.com,ssegawajesse@gmail.com'),

  auth: {
    jwtSecret: process.env.JWT_SECRET || (isProd ? '' : 'dev-only-secret-change-me'),
    adminPassword: process.env.ADMIN_PASSWORD || (isProd ? '' : 'ChangeMe123!'),
  },

  databaseUrl: process.env.DATABASE_URL || '',
  dataFile: process.env.DATA_FILE || path.join(__dirname, 'data', 'db.json'),

  supabase: {
    url: process.env.SUPABASE_URL || '',
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    bucket: process.env.SUPABASE_BUCKET || 'freeport-media',
  },

  mail: {
    from: process.env.MAIL_FROM || 'Freeport Safaris <no-reply@freeportsafaris.com>',
    resendKey: process.env.RESEND_API_KEY || '',
    smtp: {
      host: process.env.SMTP_HOST || '',
      port: Number(process.env.SMTP_PORT) || 465,
      secure: (process.env.SMTP_SECURE || 'true') === 'true',
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
    },
  },

  ai: {
    apiKey: process.env.ANTHROPIC_API_KEY || '',
    model: process.env.ANTHROPIC_MODEL || 'claude-opus-5-5',
  },
};

if (isProd && (!config.auth.jwtSecret || !config.auth.adminPassword)) {
  throw new Error('JWT_SECRET and ADMIN_PASSWORD must be set in production. See .env.example.');
}

module.exports = config;
