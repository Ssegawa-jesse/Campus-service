'use strict';
const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const { db } = require('../db');
const emails = require('../services/emails');
const { saveImage, ACCEPTED_TYPES } = require('../services/storage');
const { signToken, requireAdmin } = require('../middleware/auth');
const v = require('../validate');

const router = express.Router();
const now = () => new Date().toISOString();

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many login attempts. Try again in 15 minutes.' } });

router.post('/login', loginLimiter, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const admin = email ? await db.findOne('admins', { email }) : null;
  const ok = admin ? await bcrypt.compare(password, admin.password_hash) : await bcrypt.compare(password, '$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva');
  if (!admin || !ok) return res.status(401).json({ error: 'Incorrect email or password.' });
  res.json({ token: signToken(admin), admin: { name: admin.name, email: admin.email, role: admin.role } });
});

router.use(requireAdmin);

router.get('/me', (req, res) => res.json({ admin: req.admin }));

router.post('/password', async (req, res) => {
  const admin = await db.get('admins', req.admin.sub);
  if (!admin || !(await bcrypt.compare(String(req.body.current || ''), admin.password_hash))) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  const next = String(req.body.next || '');
  if (next.length < 10) throw new v.ValidationError('New password must be at least 10 characters.');
  await db.update('admins', admin.id, { password_hash: await bcrypt.hash(next, 10) });
  res.json({ ok: true });
});

router.get('/stats', async (req, res) => {
  const [bookings, pendingBookings, tours, posts, pendingComments, pendingReviews, unread] = await Promise.all([
    db.count('bookings'), db.count('bookings', { status: 'Pending' }), db.count('tours'), db.count('posts'),
    db.count('comments', { status: 'pending' }), db.count('reviews', { status: 'pending' }), db.count('messages', { is_read: false }),
  ]);
  res.json({ bookings, pendingBookings, tours, posts, pendingComments, pendingReviews, unread });
});

/* ---------- Uploads ---------- */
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

/* ---------- Bookings ---------- */
router.get('/bookings', async (req, res) => {
  res.json(await db.all('bookings', { orderBy: 'created_at', desc: true }));
});
router.patch('/bookings/:id/status', async (req, res) => {
  const status = req.body.status;
  if (!['Pending', 'Confirmed', 'Cancelled'].includes(status)) throw new v.ValidationError('Invalid status.');
  const existing = await db.get('bookings', req.params.id);
  if (!existing) return res.status(404).json({ error: 'Booking not found' });
  const booking = await db.update('bookings', existing.id, { status, updated_at: now() });
  if (existing.status !== status) emails.bookingStatusChanged(booking);
  res.json(booking);
});
router.delete('/bookings/:id', async (req, res) => {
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
    const [title, ...rest] = line.split('::');
    return { title: title.trim(), details: rest.join('::').trim() };
  });
  return list.slice(0, 30).map((d, i) => ({ day: i + 1, title: String(d.title || `Day ${i + 1}`).slice(0, 150), details: String(d.details || '').slice(0, 1500) }));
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
    updated_at: now(),
  };
}
router.get('/tours', async (req, res) => res.json(await db.all('tours', { orderBy: 'created_at', desc: true })));
router.post('/tours', async (req, res) => {
  const tour = await db.insert('tours', { id: crypto.randomUUID(), ...(await tourFromBody(req.body)), created_at: now() });
  res.status(201).json(tour);
});
router.put('/tours/:id', async (req, res) => {
  if (!(await db.get('tours', req.params.id))) return res.status(404).json({ error: 'Tour not found' });
  res.json(await db.update('tours', req.params.id, await tourFromBody(req.body, req.params.id)));
});
router.delete('/tours/:id', async (req, res) => res.json({ ok: await db.remove('tours', req.params.id) }));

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
    excerpt: v.str(body.excerpt, { max: 400, name: 'Excerpt' }) || `${content.replace(/\s+/g, ' ').slice(0, 180)}…`,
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

/* ---------- Messages inbox ---------- */
router.get('/messages', async (req, res) => res.json(await db.all('messages', { orderBy: 'created_at', desc: true })));
router.patch('/messages/:id/read', async (req, res) => {
  const row = await db.update('messages', req.params.id, { is_read: req.body.is_read !== false });
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(row);
});
router.delete('/messages/:id', async (req, res) => res.json({ ok: await db.remove('messages', req.params.id) }));

module.exports = router;
