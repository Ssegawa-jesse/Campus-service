'use strict';
// Website settings (images and text) and the email account, editable from the admin dashboard.
const crypto = require('crypto');
const config = require('../config');
const { db } = require('../db');

const DEFAULT_SITE = {
  logo: '/img/logo.webp',
  hero_eyebrow: 'Freeport Safaris East African Ltd',
  hero_title: 'Discover the wild heart of East Africa',
  hero_subtitle: 'Gorilla treks in misty forests, the thunder of Murchison Falls and endless savanna sunsets. Tailor-made safaris planned by a local team in Kampala.',
  hero_images: ['/img/scenes/savanna.svg', '/img/scenes/gorilla.svg', '/img/scenes/falls.svg', '/img/scenes/lake.svg'],
  banner_tours: '/img/scenes/savanna.svg',
  banner_blog: '/img/scenes/nile.svg',
  banner_contact: '/img/scenes/mountains.svg',
  banner_operators: '/img/scenes/crater.svg',
  cta_title: 'Not sure where to start?',
  cta_text: 'Ask Freeport AI, chat with us on WhatsApp, or send a custom trip request. We reply fast.',
};
const TEXT_KEYS = ['hero_eyebrow', 'hero_title', 'hero_subtitle', 'cta_title', 'cta_text'];
const IMAGE_KEYS = ['logo', 'banner_tours', 'banner_blog', 'banner_contact', 'banner_operators'];

let siteCache = null;
let emailCache = null;

/* ---------- secret encryption (email passwords / API keys at rest) ---------- */
const key = () => crypto.createHash('sha256').update(`${config.auth.jwtSecret}:email-settings`).digest();
function encrypt(text) {
  if (!text) return '';
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return `v1:${iv.toString('base64')}:${c.getAuthTag().toString('base64')}:${enc.toString('base64')}`;
}
function decrypt(blob) {
  if (!blob) return '';
  try {
    const [, iv, tag, data] = blob.split(':');
    const d = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
    d.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(data, 'base64')), d.final()]).toString('utf8');
  } catch {
    return null; // JWT_SECRET changed: the password must be entered again
  }
}

async function getSite() {
  if (!siteCache) {
    const row = await db.get('settings', 'site');
    siteCache = { ...DEFAULT_SITE, ...(row?.value || {}) };
  }
  return siteCache;
}

async function saveSite(input) {
  const current = await getSite();
  const next = { ...current };
  const okUrl = (u) => typeof u === 'string' && /^(https?:\/\/|\/)/.test(u) && u.length < 1000;
  for (const k of TEXT_KEYS) if (typeof input[k] === 'string') next[k] = input[k].trim().slice(0, k === 'hero_subtitle' || k === 'cta_text' ? 400 : 160) || DEFAULT_SITE[k];
  for (const k of IMAGE_KEYS) if (input[k] !== undefined) next[k] = okUrl(input[k]) ? input[k] : DEFAULT_SITE[k];
  if (Array.isArray(input.hero_images)) {
    const list = input.hero_images.filter(okUrl).slice(0, 10);
    next.hero_images = list.length ? list : DEFAULT_SITE.hero_images;
  }
  const row = { id: 'site', value: next, updated_at: new Date().toISOString() };
  if (await db.get('settings', 'site')) await db.update('settings', 'site', row); else await db.insert('settings', row);
  siteCache = next;
  return next;
}

/* ---------- email account ---------- */
// Dashboard settings win over .env values, so the site owner never has to edit files.
async function getEmail() {
  if (!emailCache) {
    const row = await db.get('settings', 'email');
    const v = row?.value || {};
    const pass = v.pass_enc ? decrypt(v.pass_enc) : '';
    const resendKey = v.resend_enc ? decrypt(v.resend_enc) : '';
    emailCache = {
      provider: v.provider || (config.mail.resendKey ? 'resend' : config.mail.smtp.user ? 'smtp' : 'none'),
      host: v.host || config.mail.smtp.host || 'smtp.gmail.com',
      port: Number(v.port) || config.mail.smtp.port || 465,
      secure: v.secure !== undefined ? Boolean(v.secure) : config.mail.smtp.secure,
      user: v.user || config.mail.smtp.user,
      pass: v.pass_enc ? pass : config.mail.smtp.pass,
      resendKey: v.resend_enc ? resendKey : config.mail.resendKey,
      from: v.from || config.mail.from,
      fromName: v.from_name || 'Freeport Safaris',
      secretLost: pass === null || resendKey === null,
      source: row ? 'dashboard' : 'env',
    };
  }
  return emailCache;
}

async function saveEmail(input) {
  const row = await db.get('settings', 'email');
  const prev = row?.value || {};
  const provider = ['gmail', 'smtp', 'resend', 'none'].includes(input.provider) ? input.provider : 'gmail';
  const value = {
    provider,
    host: provider === 'gmail' ? 'smtp.gmail.com' : String(input.host || '').trim().slice(0, 200),
    port: provider === 'gmail' ? 465 : Number(input.port) || 465,
    secure: provider === 'gmail' ? true : input.secure !== false,
    user: String(input.user || '').trim().slice(0, 200),
    from: String(input.from || '').trim().slice(0, 200),
    from_name: String(input.from_name || 'Freeport Safaris').trim().slice(0, 80),
    // Blank password field = keep the saved one. Gmail shows app passwords with spaces; strip them.
    pass_enc: input.pass ? encrypt(String(input.pass).replace(/\s+/g, '')) : prev.pass_enc || '',
    resend_enc: input.resend_key ? encrypt(String(input.resend_key).trim()) : prev.resend_enc || '',
  };
  const doc = { id: 'email', value, updated_at: new Date().toISOString() };
  if (row) await db.update('settings', 'email', doc); else await db.insert('settings', doc);
  emailCache = null;
  return getEmail();
}

module.exports = { DEFAULT_SITE, getSite, saveSite, getEmail, saveEmail };
