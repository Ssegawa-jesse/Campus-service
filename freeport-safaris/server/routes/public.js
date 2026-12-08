'use strict';
const express = require('express');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const { db } = require('../db');
const emails = require('../services/emails');
const { askAssistant } = require('../services/assistant');
const settings = require('../services/settings');
const bcrypt = require('bcryptjs');
const v = require('../validate');

const router = express.Router();
const now = () => new Date().toISOString();

const formLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many submissions. Please try again in a few minutes.' } });
const aiLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 40, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Freeport AI needs a short break. Please try again in a few minutes or WhatsApp us.' } });

// Bots fill the hidden "website" field; real visitors never see it.
const isBot = (req) => Boolean(req.body && req.body.website);

const publicTour = (t) => t;
const publicPost = ({ ...p }) => p;

// Editable images/text plus the team and partner operators shown on the website.
router.get('/site', async (req, res) => {
  const users = (await db.all('admins', { where: { status: 'approved' } }))
    .filter((u) => u.show_on_site)
    .sort((a, b) => (a.sort_order ?? 50) - (b.sort_order ?? 50) || a.name.localeCompare(b.name));
  const card = (u) => ({ id: u.id, name: u.name, title: u.title || '', company: u.company || '', photo: u.photo || '', bio: u.bio || '', phone: u.phone || '', email: u.email, website: u.website || '' });
  res.set('Cache-Control', 'no-cache');
  res.json({
    company: config.company,
    settings: await settings.getSite(),
    team: users.filter((u) => u.role === 'admin').map(card),
    partners: users.filter((u) => u.role === 'operator').map(card),
  });
});

router.post('/operators/apply', formLimiter, async (req, res) => {
  // "website" is a real field on this form, so its hidden bot trap is called website_hp.
  if (req.body.website_hp) return res.status(201).json({ ok: true });
  const email = v.email(req.body.email);
  const password = String(req.body.password || '');
  if (password.length < 10) throw new v.ValidationError('Password must be at least 10 characters.');
  if (password.length > 200) throw new v.ValidationError('Password is too long.');
  if (await db.findOne('admins', { email })) throw new v.ValidationError('An account with this email already exists. Log in, or contact us if you need help.');
  const op = {
    id: crypto.randomUUID(),
    email,
    name: v.str(req.body.name, { max: 120, required: true, name: 'Contact name' }),
    company: v.str(req.body.company, { max: 150, required: true, name: 'Company name' }),
    phone: v.str(req.body.phone, { max: 40, required: true, name: 'Phone' }),
    website: v.str(req.body.website, { max: 200, name: 'Website' }),
    bio: v.str(req.body.bio, { max: 1000, name: 'About your company' }),
    title: 'Partner operator',
    role: 'operator',
    status: 'pending',
    photo: '',
    show_on_site: true,
    sort_order: 50,
    password_hash: await bcrypt.hash(password, 10),
    created_at: now(),
    updated_at: now(),
  };
  await db.insert('admins', op);
  emails.operatorApplied(op);
  res.status(201).json({ ok: true, message: 'Application received! We will email you as soon as your account is approved.' });
});

// Average star rating per tour from approved reviews.
async function ratingsByTour() {
  const out = {};
  for (const r of await db.all('reviews', { where: { status: 'approved' } })) {
    if (!r.tour_id) continue;
    const o = (out[r.tour_id] ||= { sum: 0, count: 0 });
    o.sum += r.rating;
    o.count += 1;
  }
  return out;
}

router.get('/tours', async (req, res) => {
  const ratings = await ratingsByTour();
  let tours = (await db.all('tours', { where: { active: true }, orderBy: 'price_usd' }))
    .map((t) => ({ ...t, rating: ratings[t.id] ? Math.round((ratings[t.id].sum / ratings[t.id].count) * 10) / 10 : null, review_count: ratings[t.id]?.count || 0 }));
  const { country, category, q, maxPrice, duration, featured, style, badge } = req.query;
  if (country) tours = tours.filter((t) => t.country.toLowerCase() === String(country).toLowerCase());
  if (style) tours = tours.filter((t) => (t.style || '').toLowerCase() === String(style).toLowerCase());
  if (badge) tours = tours.filter((t) => (t.badge || '').toLowerCase() === String(badge).toLowerCase());
  if (category) tours = tours.filter((t) => t.category.toLowerCase() === String(category).toLowerCase());
  if (featured === 'true') tours = tours.filter((t) => t.featured);
  if (maxPrice) tours = tours.filter((t) => t.price_usd <= Number(maxPrice));
  if (duration) {
    const [lo, hi] = String(duration).split('-').map(Number);
    tours = tours.filter((t) => t.duration_days >= (lo || 0) && t.duration_days <= (hi || 999));
  }
  if (q) {
    const needle = String(q).toLowerCase();
    tours = tours.filter((t) => `${t.title} ${t.destination} ${t.country} ${t.category} ${t.summary}`.toLowerCase().includes(needle));
  }
  res.json(tours.map(publicTour));
});

router.get('/tours/:slug', async (req, res) => {
  const tour = await db.findOne('tours', { slug: req.params.slug, active: true });
  if (!tour) return res.status(404).json({ error: 'Tour not found' });
  const reviews = (await db.all('reviews', { where: { status: 'approved', tour_id: tour.id }, orderBy: 'created_at', desc: true }))
    .map(({ id, name, country, rating, title, body, created_at }) => ({ id, name, country, rating, title, body, created_at }));
  const related = (await db.all('tours', { where: { active: true } }))
    .filter((t) => t.id !== tour.id && (t.country === tour.country || t.style === tour.style)).slice(0, 3);
  const questions = (await db.all('tour_questions', { where: { tour_id: tour.id, status: 'answered' }, orderBy: 'answered_at', desc: true }))
    .map(({ id, name, question, answer, answered_by, created_at, answered_at }) => ({ id, name, question, answer, answered_by, created_at, answered_at }));
  const breakdown = [5, 4, 3, 2, 1].map((n) => ({ stars: n, count: reviews.filter((r) => r.rating === n).length }));
  const rating = reviews.length ? Math.round((reviews.reduce((a, r) => a + r.rating, 0) / reviews.length) * 10) / 10 : null;
  res.json({ ...publicTour(tour), reviews, rating, review_count: reviews.length, breakdown, related, questions });
});

router.post('/tours/:slug/questions', formLimiter, async (req, res) => {
  if (isBot(req)) return res.status(201).json({ ok: true });
  const tour = await db.findOne('tours', { slug: req.params.slug, active: true });
  if (!tour) return res.status(404).json({ error: 'Tour not found' });
  const q = {
    id: crypto.randomUUID(),
    tour_id: tour.id,
    name: v.str(req.body.name, { max: 80, required: true, name: 'Name' }),
    email: v.email(req.body.email),
    question: v.str(req.body.question, { max: 2000, required: true, name: 'Question' }),
    answer: '',
    answered_by: '',
    status: 'pending',
    created_at: now(),
    answered_at: null,
  };
  await db.insert('tour_questions', q);
  emails.questionReceived(q, tour);
  res.status(201).json({ ok: true, message: 'Thank you! We will answer by email, usually within a few hours.' });
});

router.get('/posts', async (req, res) => {
  let posts = await db.all('posts', { where: { published: true }, orderBy: 'published_at', desc: true });
  if (req.query.category) posts = posts.filter((p) => p.category === req.query.category);
  if (req.query.q) {
    const needle = String(req.query.q).toLowerCase();
    posts = posts.filter((p) => `${p.title} ${p.excerpt} ${p.content}`.toLowerCase().includes(needle));
  }
  const limit = Math.min(Number(req.query.limit) || 50, 100);
  const approved = await db.all('comments', { where: { status: 'approved' } });
  res.json(posts.slice(0, limit).map((p) => ({ ...publicPost(p), content: undefined, comment_count: approved.filter((c) => c.post_id === p.id).length })));
});

router.get('/posts/:slug', async (req, res) => {
  const post = await db.findOne('posts', { slug: req.params.slug, published: true });
  if (!post) return res.status(404).json({ error: 'Post not found' });
  const comments = (await db.all('comments', { where: { post_id: post.id, status: 'approved' }, orderBy: 'created_at' }))
    .map(({ id, name, body, created_at }) => ({ id, name, body, created_at }));
  const related = (await db.all('posts', { where: { published: true }, orderBy: 'published_at', desc: true }))
    .filter((p) => p.id !== post.id).slice(0, 3).map(({ slug, title, cover_image, published_at }) => ({ slug, title, cover_image, published_at }));
  res.json({ ...publicPost(post), comments, related });
});

router.post('/posts/:slug/comments', formLimiter, async (req, res) => {
  if (isBot(req)) return res.status(201).json({ ok: true });
  const post = await db.findOne('posts', { slug: req.params.slug, published: true });
  if (!post) return res.status(404).json({ error: 'Post not found' });
  const name = v.str(req.body.name, { max: 80, required: true, name: 'Name' });
  const email = v.email(req.body.email);
  const body = v.str(req.body.body, { max: 3000, required: true, name: 'Comment' });
  await db.insert('comments', { id: crypto.randomUUID(), post_id: post.id, name, email, body, status: 'pending', created_at: now() });
  emails.feedbackReceived('comment', { name, email, body, details: [['On post', post.title], ['Link', `${config.siteUrl}/post.html?slug=${post.slug}`]] });
  res.status(201).json({ ok: true, message: 'Thank you! Your comment is awaiting approval.' });
});

router.get('/reviews', async (req, res) => {
  const reviews = await db.all('reviews', { where: { status: 'approved' }, orderBy: 'created_at', desc: true });
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  res.json({
    average: Math.round(avg * 10) / 10,
    count: reviews.length,
    reviews: reviews.slice(0, 30).map(({ id, name, country, rating, title, body, created_at }) => ({ id, name, country, rating, title, body, created_at })),
  });
});

router.post('/reviews', formLimiter, async (req, res) => {
  if (isBot(req)) return res.status(201).json({ ok: true });
  const name = v.str(req.body.name, { max: 80, required: true, name: 'Name' });
  const email = v.email(req.body.email);
  const country = v.str(req.body.country, { max: 60, name: 'Country' });
  const rating = v.int(req.body.rating, { min: 1, max: 5, name: 'Rating' });
  const title = v.str(req.body.title, { max: 120, name: 'Title' });
  const body = v.str(req.body.body, { max: 3000, required: true, name: 'Review' });
  let tourTitle = '';
  let tourId = null;
  if (req.body.tour_id) {
    const tour = await db.get('tours', String(req.body.tour_id));
    if (tour) { tourId = tour.id; tourTitle = tour.title; }
  }
  await db.insert('reviews', { id: crypto.randomUUID(), name, email, country, rating, title, body, tour_id: tourId, status: 'pending', created_at: now() });
  emails.feedbackReceived('review', { name, email, body, details: [['Rating', `${'★'.repeat(rating)}${'☆'.repeat(5 - rating)} (${rating}/5)`], ['Title', title], ['Country', country], ['Tour', tourTitle]] });
  res.status(201).json({ ok: true, message: 'Thank you for your review! It will appear once approved.' });
});

router.post('/bookings', formLimiter, async (req, res) => {
  if (isBot(req)) return res.status(201).json({ ok: true, reference: 'FS-PENDING' });
  const tour = await db.get('tours', v.str(req.body.tour_id, { max: 60, required: true, name: 'Tour' }));
  if (!tour || !tour.active) throw new v.ValidationError('Please choose a tour.');
  const booking = {
    id: crypto.randomUUID(),
    reference: `FS-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    full_name: v.str(req.body.full_name, { max: 120, required: true, name: 'Full name' }),
    email: v.email(req.body.email),
    phone: v.str(req.body.phone, { max: 40, required: true, name: 'Phone / WhatsApp number' }),
    tour_id: tour.id,
    tour_title: tour.title,
    travel_date: v.date(req.body.travel_date, { name: 'Travel date', future: true }),
    adults: v.int(req.body.adults, { min: 1, max: 50, name: 'Adults' }),
    children: v.int(req.body.children, { min: 0, max: 50, name: 'Children', fallback: 0 }),
    special_requests: v.str(req.body.special_requests, { max: 2000, name: 'Special requests' }),
    status: 'Pending',
    created_at: now(),
    updated_at: now(),
  };
  await db.insert('bookings', booking);
  const owner = tour.owner_id ? await db.get('admins', tour.owner_id) : null;
  emails.bookingReceived(booking, owner?.status === 'approved' ? owner.email : null);
  res.status(201).json({ ok: true, reference: booking.reference, message: 'Booking received! A confirmation email is on its way.' });
});

router.post('/messages', formLimiter, async (req, res) => {
  if (isBot(req)) return res.status(201).json({ ok: true });
  const type = ['general', 'custom_trip', 'assistant'].includes(req.body.type) ? req.body.type : 'general';
  const msg = {
    id: crypto.randomUUID(),
    name: v.str(req.body.name, { max: 120, required: true, name: 'Name' }),
    email: v.email(req.body.email),
    phone: v.str(req.body.phone, { max: 40, name: 'Phone' }),
    subject: v.str(req.body.subject, { max: 160, name: 'Subject' }) || ({ custom_trip: 'Custom trip request', assistant: 'Freeport AI chat' }[type] || 'General enquiry'),
    type,
    body: v.str(req.body.body, { max: type === 'assistant' ? 20000 : 5000, required: true, name: 'Message' }),
    is_read: false,
    created_at: now(),
  };
  await db.insert('messages', msg);
  emails.feedbackReceived('message', { name: msg.name, email: msg.email, body: msg.body, details: [['Phone', msg.phone], ['Subject', msg.subject], ['Type', type.replace('_', ' ')]] });
  res.status(201).json({ ok: true, message: 'Thank you! Your message has been sent. Check your inbox for a confirmation.' });
});

router.get('/gallery', async (req, res) => {
  const seen = new Set();
  const items = [];
  const add = (src, caption, link) => { if (src && !seen.has(src)) { seen.add(src); items.push({ src, caption, link }); } };
  const posts = await db.all('posts', { where: { published: true }, orderBy: 'published_at', desc: true });
  for (const p of posts) for (const src of [p.cover_image, ...(p.images || [])]) add(src, p.title, `/post.html?slug=${p.slug}`);
  const tours = await db.all('tours', { where: { active: true } });
  for (const t of tours) for (const src of [t.cover_image, ...(t.gallery || [])]) add(src, t.title, `/tours.html?tour=${t.slug}`);
  res.json(items.slice(0, Math.min(Number(req.query.limit) || 24, 60)));
});

router.post('/assistant', aiLimiter, async (req, res) => {
  const raw = Array.isArray(req.body.messages) ? req.body.messages.slice(-16) : [];
  const messages = raw
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 2000) }));
  while (messages.length && messages[0].role !== 'user') messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== 'user') throw new v.ValidationError('Please type a question.');
  const tours = await db.all('tours', { where: { active: true }, orderBy: 'price_usd' });
  res.json(await askAssistant(messages, tours, await settings.getSite()));
});

module.exports = router;
