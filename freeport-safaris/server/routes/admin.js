'use strict';
// Dashboard API. Administrators can do everything; approved partner operators can manage
// their own profile and tours (tours go live only after an administrator publishes them).
const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const { db } = require('../db');
const emails = require('../services/emails');
const settings = require('../services/settings');
const { sendMail, mailStatus, resetStatus, previewHtml } = require('../services/mailer');
const { saveImage, ACCEPTED_TYPES, VIDEO_TYPES, directUploadUrl } = require('../services/storage');
const { signToken, requireUser, requireAdmin, publicUser } = require('../middleware/auth');
const v = require('../validate');

const router = express.Router();
const now = () => new Date().toISOString();
const isAdmin = (req) => req.user.role === 'admin';

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many login attempts. Try again in 15 minutes.' } });
const DUMMY_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8.8xYqY1Zl1D3b4b0Yb9d8kQf5yT8W';

router.post('/login', loginLimiter, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const user = email ? await db.findOne('admins', { email }) : null;
  const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) return res.status(401).json({ error: 'Incorrect email or password.' });
  if (user.status === 'pending') return res.status(403).json({ error: 'Your operator account is waiting for approval. We will email you as soon as it is approved.' });
  if (user.status !== 'approved') return res.status(403).json({ error: 'This account is not active. Please contact the Freeport Safaris team.' });
  res.json({ token: signToken(user), user: publicUser(user) });
});

router.use(requireUser);

/* ---------- My profile (everyone) ---------- */
router.get('/me', (req, res) => res.json({ user: publicUser(req.user) }));

router.put('/profile', async (req, res) => {
  const b = req.body;
  const patch = {
    name: v.str(b.name, { max: 120, required: true, name: 'Name' }),
    title: v.str(b.title, { max: 80, name: 'Job title' }),
    company: v.str(b.company, { max: 150, name: 'Company' }),
    phone: v.str(b.phone, { max: 40, name: 'Phone' }),
    website: v.str(b.website, { max: 200, name: 'Website' }),
    bio: v.str(b.bio, { max: 1000, name: 'About' }),
    photo: b.photo ? (v.urls([b.photo])[0] || '') : '',
    show_on_site: Boolean(b.show_on_site),
    updated_at: now(),
  };
  res.json({ user: publicUser(await db.update('admins', req.user.id, patch)) });
});

router.post('/password', async (req, res) => {
  if (!(await bcrypt.compare(String(req.body.current || ''), req.user.password_hash))) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  const next = String(req.body.next || '');
  if (next.length < 10) throw new v.ValidationError('New password must be at least 10 characters.');
  await db.update('admins', req.user.id, { password_hash: await bcrypt.hash(next, 10), updated_at: now() });
  res.json({ ok: true });
});

/* ---------- Uploads (everyone) ---------- */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 12 },
  fileFilter: (req, file, cb) => cb(ACCEPTED_TYPES.includes(file.mimetype) ? null : new v.ValidationError(`${file.originalname} is not a supported image (JPG, PNG, WebP, GIF, AVIF).`), true),
});
router.post('/upload', upload.array('images', 12), async (req, res) => {
  if (!req.files?.length) throw new v.ValidationError('Choose at least one image.');
  const urls = [];
  for (const f of req.files) urls.push(await saveImage(f));
  res.status(201).json({ urls });
});

// Videos (admins only), e.g. the home page background video.
const uploadVideo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 80 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => cb(VIDEO_TYPES.includes(file.mimetype) ? null : new v.ValidationError('Please choose an MP4 or WebM video.'), true),
});
// Big videos go straight from the browser to Supabase Storage when it is set up.
router.post('/upload-url', requireAdmin, async (req, res) => {
  const type = String(req.body.type || '');
  if (!VIDEO_TYPES.includes(type)) throw new v.ValidationError('Please choose an MP4 or WebM video.');
  const direct = await directUploadUrl(type);
  res.json(direct ? { mode: 'direct', ...direct } : { mode: 'server' });
});
router.post('/upload-video', requireAdmin, uploadVideo.single('video'), async (req, res) => {
  if (!req.file) throw new v.ValidationError('Choose a video file.');
  res.status(201).json({ url: await saveImage(req.file) });
});

/* ---------- Overview ---------- */
async function myTourIds(req) {
  return (await db.all('tours', { where: { owner_id: req.user.id } })).map((t) => t.id);
}
router.get('/stats', async (req, res) => {
  if (!isAdmin(req)) {
    const tours = await db.all('tours', { where: { owner_id: req.user.id } });
    const ids = new Set(tours.map((t) => t.id));
    const bookings = (await db.all('bookings')).filter((b) => ids.has(b.tour_id));
    return res.json({ role: 'operator', tours: tours.length, liveTours: tours.filter((t) => t.active).length, bookings: bookings.length, pendingBookings: bookings.filter((b) => b.status === 'Pending').length });
  }
  const [bookings, pendingBookings, tours, posts, pendingComments, pendingReviews, unread, pendingOperators, pendingQuestions, toursToReview] = await Promise.all([
    db.count('bookings'), db.count('bookings', { status: 'Pending' }), db.count('tours'), db.count('posts'),
    db.count('comments', { status: 'pending' }), db.count('reviews', { status: 'pending' }), db.count('messages', { is_read: false }),
    db.count('admins', { status: 'pending' }),
    db.count('tour_questions', { status: 'pending' }),
    (await db.all('tours', { where: { active: false } })).filter((t) => t.owner_id).length,
  ]);
  const mail = await mailStatus();
  res.json({ role: 'admin', bookings, pendingBookings, tours, posts, pendingComments, pendingReviews, unread, pendingOperators, pendingQuestions, toursToReview, mailMode: mail.mode, mailError: mail.lastError });
});

/* ---------- Bookings ---------- */
router.get('/bookings', async (req, res) => {
  const all = await db.all('bookings', { orderBy: 'created_at', desc: true });
  if (isAdmin(req)) return res.json(all);
  const ids = new Set(await myTourIds(req));
  res.json(all.filter((b) => ids.has(b.tour_id)));
});
router.patch('/bookings/:id/status', requireAdmin, async (req, res) => {
  const status = req.body.status;
  if (!['Pending', 'Confirmed', 'Cancelled'].includes(status)) throw new v.ValidationError('Invalid status.');
  const existing = await db.get('bookings', req.params.id);
  if (!existing) return res.status(404).json({ error: 'Booking not found' });
  const booking = await db.update('bookings', existing.id, { status, updated_at: now() });
  if (existing.status !== status) emails.bookingStatusChanged(booking);
  res.json(booking);
});
router.delete('/bookings/:id', requireAdmin, async (req, res) => {
  res.json({ ok: await db.remove('bookings', req.params.id) });
});

/* ---------- Tours ---------- */
async function uniqueSlug(table, base, id) {
  let slug = v.slugify(base) || 'item';
  for (let i = 2; ; i++) {
    const found = await db.findOne(table, { slug });
    if (!found || found.id === id) return slug;
    slug = `${v.slugify(base)}-${i}`;
  }
}
function parseItinerary(input) {
  const list = Array.isArray(input) ? input : v.lines(input, 30).map((line) => {
    // Title :: details :: accommodation :: meals  (the last two are optional)
    const [title, details = '', accommodation = '', meals = ''] = line.split('::').map((x) => x.trim());
    return { title, details, accommodation, meals };
  });
  return list.slice(0, 30).map((d, i) => ({
    day: i + 1,
    title: String(d.title || `Day ${i + 1}`).slice(0, 150),
    destination: String(d.destination || '').slice(0, 150),
    details: String(d.details || '').slice(0, 3000),
    activities: v.lines(d.activities, 15),
    image: v.urls([d.image])[0] || '',
    accommodation: String(d.accommodation || '').slice(0, 200),
    meals: String(d.meals || '').slice(0, 120),
  }));
}
async function tourFromBody(body, id) {
  const title = v.str(body.title, { max: 150, required: true, name: 'Title' });
  const gallery = v.urls(body.gallery);
  return {
    title,
    slug: await uniqueSlug('tours', body.slug || title, id),
    country: v.str(body.country, { max: 60, required: true, name: 'Country' }),
    destination: v.str(body.destination, { max: 150, required: true, name: 'Destination' }),
    category: v.str(body.category, { max: 60, required: true, name: 'Category' }),
    duration_days: v.int(body.duration_days, { min: 1, max: 60, name: 'Duration' }),
    price_usd: v.int(body.price_usd, { min: 0, max: 1000000, name: 'Price' }),
    summary: v.str(body.summary, { max: 300, required: true, name: 'Summary' }),
    description: v.str(body.description, { max: 8000, name: 'Description' }),
    highlights: v.lines(body.highlights),
    itinerary: parseItinerary(body.itinerary),
    includes: v.lines(body.includes),
    excludes: v.lines(body.excludes),
    cover_image: v.urls([body.cover_image])[0] || gallery[0] || '/img/scenes/savanna.svg',
    gallery,
    featured: Boolean(body.featured),
    active: body.active === undefined ? true : Boolean(body.active),
    group_size: v.str(body.group_size, { max: 60, name: 'Group size' }),
    style: v.str(body.style, { max: 60, name: 'Safari type' }),
    transport: v.str(body.transport, { max: 80, name: 'Transport' }),
    badge: v.str(body.badge, { max: 40, name: 'Label' }),
    arrival_info: v.str(body.arrival_info, { max: 1000, name: 'Arrival information' }),
    departure_info: v.str(body.departure_info, { max: 1000, name: 'End of tour information' }),
    updated_at: now(),
  };
}
async function withOwners(tours) {
  const users = Object.fromEntries((await db.all('admins')).map((u) => [u.id, u]));
  return tours.map((t) => ({ ...t, owner_name: t.owner_id ? (users[t.owner_id]?.company || users[t.owner_id]?.name || 'Operator') : '' }));
}
router.get('/tours', async (req, res) => {
  const tours = await db.all('tours', { orderBy: 'created_at', desc: true });
  res.json(await withOwners(isAdmin(req) ? tours : tours.filter((t) => t.owner_id === req.user.id)));
});
router.post('/tours', async (req, res) => {
  const data = await tourFromBody(req.body);
  if (!isAdmin(req)) Object.assign(data, { owner_id: req.user.id, active: false, featured: false, badge: '' });
  const tour = await db.insert('tours', { id: crypto.randomUUID(), ...data, created_at: now() });
  if (!isAdmin(req)) emails.tourNeedsReview(tour, req.user);
  res.status(201).json(tour);
});
router.put('/tours/:id', async (req, res) => {
  const existing = await db.get('tours', req.params.id);
  if (!existing || (!isAdmin(req) && existing.owner_id !== req.user.id)) return res.status(404).json({ error: 'Tour not found' });
  const data = await tourFromBody(req.body, existing.id);
  // Operator changes go back for review before they appear on the website.
  if (!isAdmin(req)) Object.assign(data, { active: false, featured: existing.featured, badge: existing.badge || '' });
  const tour = await db.update('tours', existing.id, data);
  if (!isAdmin(req)) emails.tourNeedsReview(tour, req.user);
  res.json(tour);
});
router.delete('/tours/:id', async (req, res) => {
  const existing = await db.get('tours', req.params.id);
  if (!existing || (!isAdmin(req) && existing.owner_id !== req.user.id)) return res.status(404).json({ error: 'Tour not found' });
  res.json({ ok: await db.remove('tours', existing.id) });
});

/* ---------- Everything below is for administrators only ---------- */
router.use(requireAdmin);

/* ---------- Website settings: images and text ---------- */
router.get('/settings/site', async (req, res) => res.json(await settings.getSite()));
router.put('/settings/site', async (req, res) => res.json(await settings.saveSite(req.body || {})));

/* ---------- Email settings ---------- */
router.get('/settings/email', async (req, res) => {
  const s = await settings.getEmail();
  res.json({
    provider: s.provider, host: s.host, port: s.port, secure: s.secure, user: s.user, from: s.from, from_name: s.fromName, footer_note: s.footerNote,
    has_pass: Boolean(s.pass), has_resend_key: Boolean(s.resendKey), secret_lost: s.secretLost, source: s.source,
    status: await mailStatus(), admin_emails: config.adminEmails,
  });
});
router.put('/settings/email', async (req, res) => {
  await settings.saveEmail(req.body || {});
  resetStatus();
  res.json({ ok: true, status: await mailStatus() });
});
router.post('/settings/email/test', async (req, res) => {
  const to = req.body.to ? v.email(req.body.to) : req.user.email;
  try {
    const { mode } = await sendMail({
      to,
      subject: 'Test email from your Freeport Safaris website',
      text: 'It works! Booking confirmations, alerts and replies will be sent from this account.',
      html: emails.layout('Your website email works! 🎉', '<p style="font-size:15px;line-height:1.6;margin:0 0 14px">This is how your emails look to clients. Booking confirmations, alerts, replies and answers to tour questions will all be sent with this design from this account.</p>'),
    });
    if (mode === 'console') return res.status(400).json({ error: 'Email is not set up yet. Enter your Gmail address and App Password, then press Save.' });
    res.json({ ok: true, message: `Test email sent to ${to}. Check the inbox (and the Spam folder).` });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

router.get('/email-preview/:type', async (req, res) => {
  const sample = emails.samples()[req.params.type];
  if (!sample) return res.status(404).json({ error: 'Unknown email type' });
  res.json({ subject: sample.subject, html: await previewHtml(sample.html) });
});

/* ---------- People: staff and partner operators ---------- */
router.get('/users', async (req, res) => {
  const users = await db.all('admins', { orderBy: 'created_at', desc: true });
  const tours = await db.all('tours');
  res.json(users.map((u) => ({ ...publicUser(u), tour_count: tours.filter((t) => t.owner_id === u.id).length })));
});
router.post('/users', async (req, res) => {
  const email = v.email(req.body.email);
  if (await db.findOne('admins', { email })) throw new v.ValidationError('An account with this email already exists.');
  const password = String(req.body.password || '');
  if (password.length < 10) throw new v.ValidationError('Password must be at least 10 characters.');
  const user = await db.insert('admins', {
    id: crypto.randomUUID(),
    email,
    name: v.str(req.body.name, { max: 120, required: true, name: 'Name' }),
    role: req.body.role === 'admin' ? 'admin' : 'operator',
    status: 'approved',
    title: v.str(req.body.title, { max: 80, name: 'Job title' }),
    company: v.str(req.body.company, { max: 150, name: 'Company' }),
    phone: v.str(req.body.phone, { max: 40, name: 'Phone' }),
    photo: '', bio: '', website: '',
    show_on_site: false,
    sort_order: 50,
    password_hash: await bcrypt.hash(password, 10),
    created_at: now(),
    updated_at: now(),
  });
  res.status(201).json(publicUser(user));
});
router.patch('/users/:id', async (req, res) => {
  const user = await db.get('admins', req.params.id);
  if (!user) return res.status(404).json({ error: 'Account not found' });
  const patch = { updated_at: now() };
  if (req.body.status !== undefined) {
    if (!['pending', 'approved', 'rejected', 'suspended'].includes(req.body.status)) throw new v.ValidationError('Invalid status.');
    if (user.id === req.user.id && req.body.status !== 'approved') throw new v.ValidationError('You cannot deactivate your own account.');
    patch.status = req.body.status;
  }
  if (req.body.role !== undefined) {
    if (user.id === req.user.id && req.body.role !== 'admin') throw new v.ValidationError('You cannot remove your own administrator access.');
    patch.role = req.body.role === 'admin' ? 'admin' : 'operator';
  }
  if (req.body.show_on_site !== undefined) patch.show_on_site = Boolean(req.body.show_on_site);
  if (req.body.sort_order !== undefined) patch.sort_order = v.int(req.body.sort_order, { min: 0, max: 999, name: 'Order' });
  const updated = await db.update('admins', user.id, patch);
  if (patch.status && patch.status !== user.status && updated.role === 'operator') emails.operatorStatusChanged(updated);
  res.json(publicUser(updated));
});
router.delete('/users/:id', async (req, res) => {
  if (req.params.id === req.user.id) throw new v.ValidationError('You cannot delete your own account.');
  const user = await db.get('admins', req.params.id);
  if (!user) return res.status(404).json({ error: 'Account not found' });
  for (const t of await db.all('tours', { where: { owner_id: user.id } })) await db.update('tours', t.id, { owner_id: null, active: false });
  res.json({ ok: await db.remove('admins', user.id) });
});

/* ---------- Blog posts ---------- */
async function postFromBody(body, existing) {
  const title = v.str(body.title, { max: 200, required: true, name: 'Title' });
  const content = v.str(body.content, { max: 50000, required: true, name: 'Content' });
  const images = v.urls(body.images);
  const published = body.published === undefined ? true : Boolean(body.published);
  return {
    title,
    slug: await uniqueSlug('posts', body.slug || title, existing?.id),
    category: v.str(body.category, { max: 60, name: 'Category' }) || 'Safari Diaries',
    excerpt: v.str(body.excerpt, { max: 400, name: 'Excerpt' }) || `${content.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/^## /gm, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim().slice(0, 180)}…`,
    content,
    images,
    cover_image: v.urls([body.cover_image])[0] || images[0] || '/img/scenes/savanna.svg',
    author: v.str(body.author, { max: 80, name: 'Author' }) || 'Freeport Safaris Team',
    published,
    published_at: published ? (existing?.published_at || now()) : (existing?.published_at || null),
    updated_at: now(),
  };
}
router.get('/posts', async (req, res) => res.json(await db.all('posts', { orderBy: 'created_at', desc: true })));
router.post('/posts', async (req, res) => {
  const post = await db.insert('posts', { id: crypto.randomUUID(), ...(await postFromBody(req.body)), created_at: now() });
  res.status(201).json(post);
});
router.put('/posts/:id', async (req, res) => {
  const existing = await db.get('posts', req.params.id);
  if (!existing) return res.status(404).json({ error: 'Post not found' });
  res.json(await db.update('posts', existing.id, await postFromBody(req.body, existing)));
});
router.delete('/posts/:id', async (req, res) => {
  for (const c of await db.all('comments', { where: { post_id: req.params.id } })) await db.remove('comments', c.id);
  res.json({ ok: await db.remove('posts', req.params.id) });
});

/* ---------- Comments & reviews moderation ---------- */
router.get('/comments', async (req, res) => {
  const [comments, posts] = await Promise.all([db.all('comments', { orderBy: 'created_at', desc: true }), db.all('posts')]);
  const titles = Object.fromEntries(posts.map((p) => [p.id, { title: p.title, slug: p.slug }]));
  res.json(comments.map((c) => ({ ...c, post_title: titles[c.post_id]?.title || '(deleted post)', post_slug: titles[c.post_id]?.slug })));
});
router.get('/reviews', async (req, res) => res.json(await db.all('reviews', { orderBy: 'created_at', desc: true })));
for (const table of ['comments', 'reviews']) {
  router.patch(`/${table}/:id/approve`, async (req, res) => {
    const row = await db.update(table, req.params.id, { status: 'approved' });
    if (!row) return res.status(404).json({ error: 'Not found' });
    res.json(row);
  });
  router.patch(`/${table}/:id/unpublish`, async (req, res) => {
    const row = await db.update(table, req.params.id, { status: 'pending' });
    if (!row) return res.status(404).json({ error: 'Not found' });
    res.json(row);
  });
  router.delete(`/${table}/:id`, async (req, res) => res.json({ ok: await db.remove(table, req.params.id) }));
}

/* ---------- Tour questions ("Inquiries") ---------- */
router.get('/questions', async (req, res) => {
  const [qs, tours] = await Promise.all([db.all('tour_questions', { orderBy: 'created_at', desc: true }), db.all('tours')]);
  const t = Object.fromEntries(tours.map((x) => [x.id, x]));
  res.json(qs.map((q) => ({ ...q, tour_title: t[q.tour_id]?.title || '(deleted tour)', tour_slug: t[q.tour_id]?.slug })));
});
router.post('/questions/:id/answer', async (req, res) => {
  const q = await db.get('tour_questions', req.params.id);
  if (!q) return res.status(404).json({ error: 'Question not found' });
  const answer = v.str(req.body.answer, { max: 4000, required: true, name: 'Answer' });
  const publish = req.body.publish !== false;
  const updated = await db.update('tour_questions', q.id, { answer, answered_by: req.user.name, status: publish ? 'answered' : 'hidden', answered_at: now() });
  const tour = await db.get('tours', q.tour_id);
  if (tour) emails.questionAnswered(updated, tour, req.user);
  res.json(updated);
});
router.patch('/questions/:id', async (req, res) => {
  if (!['answered', 'hidden', 'pending'].includes(req.body.status)) throw new v.ValidationError('Invalid status.');
  const q = await db.update('tour_questions', req.params.id, { status: req.body.status });
  if (!q) return res.status(404).json({ error: 'Question not found' });
  res.json(q);
});
router.delete('/questions/:id', async (req, res) => res.json({ ok: await db.remove('tour_questions', req.params.id) }));

/* ---------- Messages inbox ---------- */
router.get('/messages', async (req, res) => res.json(await db.all('messages', { orderBy: 'created_at', desc: true })));
router.patch('/messages/:id/read', async (req, res) => {
  const row = await db.update('messages', req.params.id, { is_read: req.body.is_read !== false });
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(row);
});
router.post('/messages/:id/reply', async (req, res) => {
  const msg = await db.get('messages', req.params.id);
  if (!msg) return res.status(404).json({ error: 'Message not found' });
  const body = v.str(req.body.body, { max: 10000, required: true, name: 'Reply' });
  if ((await mailStatus()).mode === 'console') return res.status(400).json({ error: 'Email is not set up yet, so the reply could not be sent. Open Email settings first.' });
  try {
    await emails.messageReply(msg, body, req.user);
  } catch (err) {
    return res.status(502).json({ error: `Reply not sent: ${err.message}` });
  }
  const replies = [...(msg.replies || []), { body, by: req.user.name, at: now() }];
  res.json(await db.update('messages', msg.id, { replies, is_read: true }));
});
router.delete('/messages/:id', async (req, res) => res.json({ ok: await db.remove('messages', req.params.id) }));

module.exports = router;
