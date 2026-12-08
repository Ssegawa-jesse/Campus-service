'use strict';
// End-to-end API tests against a temporary file database. Run: npm test
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'freeport-'));
process.env.DATA_FILE = path.join(tmp, 'db.json');
process.env.ADMIN_PASSWORD = 'test-password-123';
// Set TEST_DATABASE_URL to run the same tests against PostgreSQL / Supabase.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || '';
process.env.ANTHROPIC_API_KEY = '';
process.env.RESEND_API_KEY = '';
process.env.SMTP_USER = '';

const { initDb } = require('../server/db');
const { createApp } = require('../server/app');

let server;
let base;
let token;
const silence = console.log;

async function call(method, url, body, auth) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (auth) headers.Authorization = `Bearer ${auth}`;
  const res = await fetch(base + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json().catch(() => null) };
}

before(async () => {
  console.log = () => {};
  await initDb();
  await new Promise((r) => { server = createApp().listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { console.log = silence; server.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

test('seeds tours and filters them', async () => {
  const all = await call('GET', '/api/tours');
  assert.equal(all.status, 200);
  assert.ok(all.data.length >= 8);
  const kenya = await call('GET', '/api/tours?country=Kenya');
  assert.ok(kenya.data.every((t) => t.country === 'Kenya'));
  const one = await call('GET', `/api/tours/${all.data[0].slug}`);
  assert.equal(one.data.id, all.data[0].id);
});

test('booking validation and creation', async () => {
  const bad = await call('POST', '/api/bookings', { full_name: 'X' });
  assert.equal(bad.status, 400);
  const [tour] = (await call('GET', '/api/tours')).data;
  const date = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const ok = await call('POST', '/api/bookings', { tour_id: tour.id, full_name: 'Jane Traveller', email: 'jane@example.com', phone: '+1 555 0100', travel_date: date, adults: 2, children: 1 });
  assert.equal(ok.status, 201);
  assert.match(ok.data.reference, /^FS-\d{6}-[0-9A-F]{4}$/);
  const past = await call('POST', '/api/bookings', { tour_id: tour.id, full_name: 'J', email: 'j@example.com', phone: '1', travel_date: '2001-01-01', adults: 1 });
  assert.equal(past.status, 400);
});

test('admin auth is required and login works', async () => {
  assert.equal((await call('GET', '/api/admin/bookings')).status, 401);
  assert.equal((await call('POST', '/api/admin/login', { email: 'brianlezen@gmail.com', password: 'nope' })).status, 401);
  const login = await call('POST', '/api/admin/login', { email: 'ssegawajesse@gmail.com', password: 'test-password-123' });
  assert.equal(login.status, 200);
  token = login.data.token;
  assert.equal(login.data.user.name, 'Ssegawa Jesse');
  assert.equal(login.data.user.role, 'admin');
  assert.equal(login.data.user.password_hash, undefined);
});

test('booking status change', async () => {
  const list = await call('GET', '/api/admin/bookings', null, token);
  assert.equal(list.data.length, 1);
  const r = await call('PATCH', `/api/admin/bookings/${list.data[0].id}/status`, { status: 'Confirmed' }, token);
  assert.equal(r.data.status, 'Confirmed');
  assert.equal((await call('PATCH', `/api/admin/bookings/${list.data[0].id}/status`, { status: 'Weird' }, token)).status, 400);
});

test('comments and reviews stay hidden until approved', async () => {
  const [post] = (await call('GET', '/api/posts')).data;
  const c = await call('POST', `/api/posts/${post.slug}/comments`, { name: 'Sam', email: 'sam@example.com', body: 'Lovely <b>story</b>' });
  assert.equal(c.status, 201);
  assert.equal((await call('GET', `/api/posts/${post.slug}`)).data.comments.length, 0);
  const pending = (await call('GET', '/api/admin/comments', null, token)).data;
  await call('PATCH', `/api/admin/comments/${pending[0].id}/approve`, null, token);
  const visible = (await call('GET', `/api/posts/${post.slug}`)).data.comments;
  assert.equal(visible.length, 1);
  assert.equal(visible[0].email, undefined, 'emails must not be exposed publicly');

  await call('POST', '/api/reviews', { name: 'Ann', email: 'ann@example.com', rating: 5, body: 'Amazing gorillas' });
  assert.equal((await call('GET', '/api/reviews')).data.count, 0);
  const rv = (await call('GET', '/api/admin/reviews', null, token)).data[0];
  await call('PATCH', `/api/admin/reviews/${rv.id}/approve`, null, token);
  const pub = (await call('GET', '/api/reviews')).data;
  assert.equal(pub.count, 1);
  assert.equal(pub.average, 5);
});

test('honeypot silently drops bots', async () => {
  const r = await call('POST', '/api/messages', { name: 'Bot', email: 'bot@example.com', body: 'spam', website: 'http://spam' });
  assert.equal(r.status, 201);
  assert.equal((await call('GET', '/api/admin/messages', null, token)).data.length, 0);
});

test('contact messages reach the inbox', async () => {
  const r = await call('POST', '/api/messages', { name: 'Lee', email: 'lee@example.com', body: 'Custom trip please', type: 'custom_trip' });
  assert.equal(r.status, 201);
  const inbox = (await call('GET', '/api/admin/messages', null, token)).data;
  assert.equal(inbox[0].subject, 'Custom trip request');
});

test('admin can create, update and delete tours and posts', async () => {
  const t = await call('POST', '/api/admin/tours', { title: 'Test Tour', country: 'Rwanda', destination: 'Volcanoes NP', category: 'Primates', duration_days: 2, price_usd: 1999, summary: 'Test', itinerary: 'Arrive :: Drive\nTrek :: Gorillas' }, token);
  assert.equal(t.status, 201);
  assert.equal(t.data.itinerary.length, 2);
  assert.equal(t.data.slug, 'test-tour');
  const u = await call('PUT', `/api/admin/tours/${t.data.id}`, { ...t.data, price_usd: 2100, itinerary: t.data.itinerary }, token);
  assert.equal(u.data.price_usd, 2100);
  assert.equal(u.data.slug, 'test-tour');
  assert.equal((await call('DELETE', `/api/admin/tours/${t.data.id}`, null, token)).data.ok, true);

  const p = await call('POST', '/api/admin/posts', { title: 'Day 1 in Bwindi', content: 'Para one.\n\nPara two.', published: false }, token);
  assert.equal(p.status, 201);
  assert.equal((await call('GET', `/api/posts/${p.data.slug}`)).status, 404, 'drafts are not public');
  await call('PUT', `/api/admin/posts/${p.data.id}`, { ...p.data, published: true }, token);
  assert.equal((await call('GET', `/api/posts/${p.data.slug}`)).status, 200);
});

test('Freeport AI falls back without an API key', async () => {
  const r = await call('POST', '/api/assistant', { messages: [{ role: 'user', content: 'How much is gorilla trekking?' }] });
  assert.equal(r.status, 200);
  assert.equal(r.data.source, 'fallback');
  assert.match(r.data.reply, /USD/);
  assert.equal((await call('POST', '/api/assistant', { messages: [] })).status, 400);
});

test('partner operators need approval and only manage their own tours', async () => {
  const apply = { company: 'Pearl Trails Ltd', name: 'Opio Mark', email: 'op@example.com', phone: '+256700000000', password: 'operator-pass-1', website: 'https://pearl.example', bio: 'Licensed operator' };
  assert.equal((await call('POST', '/api/operators/apply', apply)).status, 201);
  assert.equal((await call('POST', '/api/operators/apply', apply)).status, 400, 'duplicate email rejected');
  const pending = await call('POST', '/api/admin/login', { email: 'op@example.com', password: 'operator-pass-1' });
  assert.equal(pending.status, 403);
  assert.match(pending.data.error, /waiting for approval/);

  const users = (await call('GET', '/api/admin/users', null, token)).data;
  const op = users.find((u) => u.email === 'op@example.com');
  assert.equal(op.status, 'pending');
  assert.equal(op.website, 'https://pearl.example', 'the real website field is kept');
  await call('PATCH', `/api/admin/users/${op.id}`, { status: 'approved' }, token);
  const login = await call('POST', '/api/admin/login', { email: 'op@example.com', password: 'operator-pass-1' });
  assert.equal(login.status, 200);
  const opToken = login.data.token;

  // admin-only areas are closed to operators
  for (const url of ['/api/admin/messages', '/api/admin/users', '/api/admin/settings/site', '/api/admin/posts']) {
    assert.equal((await call('GET', url, null, opToken)).status, 403, url);
  }
  // operator tours start hidden until an admin publishes them
  const t = await call('POST', '/api/admin/tours', { title: 'Sipi Falls Hike', country: 'Uganda', destination: 'Sipi', category: 'Adventure', duration_days: 2, price_usd: 300, summary: 'Waterfalls', active: true, featured: true }, opToken);
  assert.equal(t.status, 201);
  assert.equal(t.data.active, false);
  assert.equal(t.data.featured, false);
  assert.equal((await call('GET', '/api/tours/sipi-falls-hike')).status, 404);
  const mine = (await call('GET', '/api/admin/tours', null, opToken)).data;
  assert.deepEqual(mine.map((x) => x.id), [t.data.id], 'operators only see their own tours');
  const other = (await call('GET', '/api/tours')).data[0];
  assert.equal((await call('DELETE', `/api/admin/tours/${other.id}`, null, opToken)).status, 404, 'cannot delete other tours');
  await call('PUT', `/api/admin/tours/${t.data.id}`, { ...t.data, active: true }, token);
  assert.equal((await call('GET', '/api/tours/sipi-falls-hike')).status, 200);

  // operator sees bookings on their tours only, and cannot change status
  const date = new Date(Date.now() + 40 * 86400000).toISOString().slice(0, 10);
  await call('POST', '/api/bookings', { tour_id: t.data.id, full_name: 'Bo', email: 'bo@example.com', phone: '1', travel_date: date, adults: 1 });
  const ob = (await call('GET', '/api/admin/bookings', null, opToken)).data;
  assert.equal(ob.length, 1);
  assert.equal((await call('PATCH', `/api/admin/bookings/${ob[0].id}/status`, { status: 'Confirmed' }, opToken)).status, 403);

  // profile photo + shown as partner on the site
  const prof = await call('PUT', '/api/admin/profile', { name: 'Opio Mark', company: 'Pearl Trails Ltd', photo: '/uploads/x.jpg', show_on_site: true }, opToken);
  assert.equal(prof.data.user.photo, '/uploads/x.jpg');
  const site = (await call('GET', '/api/site')).data;
  assert.equal(site.partners[0].company, 'Pearl Trails Ltd');
  assert.equal(site.team.length, 2);

  // suspending locks them out immediately
  await call('PATCH', `/api/admin/users/${op.id}`, { status: 'suspended' }, token);
  assert.equal((await call('GET', '/api/admin/tours', null, opToken)).status, 401);
});

test('website images and text are editable', async () => {
  const before = (await call('GET', '/api/site')).data.settings;
  assert.ok(before.hero_images.length > 0);
  const saved = await call('PUT', '/api/admin/settings/site', { hero_title: 'Karibu Uganda', hero_images: ['/uploads/a.jpg', 'javascript:alert(1)', '/uploads/b.jpg'], banner_tours: '/uploads/t.jpg', logo: 'bad-url' }, token);
  assert.equal(saved.status, 200);
  const after = (await call('GET', '/api/site')).data.settings;
  assert.equal(after.hero_title, 'Karibu Uganda');
  assert.deepEqual(after.hero_images, ['/uploads/a.jpg', '/uploads/b.jpg']);
  assert.equal(after.banner_tours, '/uploads/t.jpg');
  assert.equal(after.logo, '/img/logo.webp', 'invalid URLs fall back to the default');
});

test('email settings: clear errors when not configured, secrets never returned', async () => {
  const test1 = await call('POST', '/api/admin/settings/email/test', {}, token);
  assert.equal(test1.status, 400);
  assert.match(test1.data.error, /not set up/);
  const msg = (await call('GET', '/api/admin/messages', null, token)).data[0];
  const reply = await call('POST', `/api/admin/messages/${msg.id}/reply`, { body: 'Thanks!' }, token);
  assert.equal(reply.status, 400);

  await call('PUT', '/api/admin/settings/email', { provider: 'gmail', user: 'brianlezen@gmail.com', pass: 'abcd efgh ijkl mnop' }, token);
  const cfg = (await call('GET', '/api/admin/settings/email', null, token)).data;
  assert.equal(cfg.has_pass, true);
  assert.equal(cfg.pass, undefined);
  assert.equal(JSON.stringify(cfg).includes('abcdefgh'), false);
  assert.equal(cfg.status.mode, 'smtp');
  assert.match(cfg.status.from, /brianlezen@gmail.com/);
  // saving again with a blank password keeps the stored one
  await call('PUT', '/api/admin/settings/email', { provider: 'gmail', user: 'brianlezen@gmail.com', pass: '' }, token);
  assert.equal((await call('GET', '/api/admin/settings/email', null, token)).data.has_pass, true);
  // switch back off so no later test tries to reach Gmail
  await call('PUT', '/api/admin/settings/email', { provider: 'none' }, token);
});

test('new destinations, safari types, labels and per-tour reviews', async () => {
  const all = (await call('GET', '/api/tours')).data;
  for (const c of ['Rwanda', 'Zanzibar', 'Burundi']) assert.ok(all.some((t) => t.country === c), c);
  const lux = (await call('GET', '/api/tours?style=Luxury')).data;
  assert.ok(lux.length && lux.every((t) => t.style === 'Luxury'));
  const deals = (await call('GET', '/api/tours?badge=Deal%20of%20the%20day')).data;
  assert.ok(deals.length >= 1);
  const bwindi = (await call('GET', '/api/tours/bwindi-gorilla-trekking-3-days')).data;
  assert.equal(bwindi.group_size, '1-7 people');
  assert.ok(Array.isArray(bwindi.reviews) && Array.isArray(bwindi.related));
  await call('POST', '/api/reviews', { name: 'Kim', email: 'kim@example.com', rating: 4, body: 'Great trek', tour_id: bwindi.id });
  const rv = (await call('GET', '/api/admin/reviews', null, token)).data.find((r) => r.name === 'Kim');
  await call('PATCH', `/api/admin/reviews/${rv.id}/approve`, null, token);
  assert.equal((await call('GET', '/api/tours/bwindi-gorilla-trekking-3-days')).data.reviews.length, 1);

  // itinerary with stay and meals
  const t = await call('POST', '/api/admin/tours', { title: 'Stay Test', country: 'Uganda', destination: 'X', category: 'Wildlife', duration_days: 1, price_usd: 1, summary: 'S', itinerary: 'Arrive :: Drive :: Lodge A :: Dinner', style: 'Budget', badge: 'Best value', group_size: '2-4', transport: 'Van' }, token);
  assert.deepEqual(t.data.itinerary[0], { day: 1, title: 'Arrive', destination: '', details: 'Drive', activities: [], image: '', accommodation: 'Lodge A', meals: 'Dinner' });
  assert.equal(t.data.badge, 'Best value');
  await call('DELETE', `/api/admin/tours/${t.data.id}`, null, token);
});

test('payment details, FAQs and booking conditions are editable', async () => {
  const s0 = (await call('GET', '/api/site')).data.settings;
  assert.ok(s0.faqs.length >= 5);
  assert.equal(s0.bank_account_number, '', 'no invented bank details');
  assert.match(s0.terms_text, /## 1\./);
  await call('PUT', '/api/admin/settings/site', {
    deposit_percent: '30', bank_name: 'Test Bank', bank_account_number: '0123', card_payment_url: 'http://insecure.example',
    faqs: [{ q: 'Q1?', a: 'A1' }, { q: '', a: 'dropped' }], terms_text: '## Terms\nBe kind.',
  }, token);
  const s1 = (await call('GET', '/api/site')).data.settings;
  assert.equal(s1.deposit_percent, '30');
  assert.equal(s1.bank_name, 'Test Bank');
  assert.equal(s1.card_payment_url, '', 'only https links are accepted');
  assert.deepEqual(s1.faqs, [{ q: 'Q1?', a: 'A1' }]);
  assert.equal(s1.terms_text, '## Terms\nBe kind.');
  await call('PUT', '/api/admin/settings/site', { deposit_percent: 'abc', bank_name: '' }, token);
  const s2 = (await call('GET', '/api/site')).data.settings;
  assert.equal(s2.deposit_percent, '');
  assert.equal(s2.bank_name, '', 'payment details can be cleared');
});

test('the version 2 tours are added once and not re-added after deletion', async () => {
  const { db } = require('../server/db');
  const { seed } = require('../server/db/seed');
  const t = await db.findOne('tours', { slug: 'discover-burundi-3-days' });
  await db.remove('tours', t.id);
  await seed(db);
  assert.equal(await db.findOne('tours', { slug: 'discover-burundi-3-days' }), null);
});

test('tours have photos, pick-up info and a day-by-day plan with activities', async () => {
  const t = (await call('GET', '/api/tours/bwindi-gorilla-trekking-3-days')).data;
  assert.match(t.cover_image, /^\/img\/photos\//);
  assert.ok(t.arrival_info && t.departure_info);
  const d2 = t.itinerary[1];
  assert.equal(d2.title, 'Gorilla trekking');
  assert.ok(d2.activities.length >= 4);
  assert.match(d2.image, /mountain-gorilla/);
  assert.ok(d2.destination && d2.accommodation && d2.meals);
  for (const slug of ['sipi-falls-mount-elgon-3-days', 'mount-elgon-wagagai-peak-5-days', 'bwindi-fly-in-gorilla-3-days']) {
    assert.equal((await call('GET', `/api/tours/${slug}`)).status, 200, slug);
  }
  assert.ok((await call('GET', '/api/tours?style=Fly-in')).data.length >= 1);
});

test('tour questions are private until answered, then shown with the answer', async () => {
  const slug = 'bwindi-gorilla-trekking-3-days';
  assert.equal((await call('POST', `/api/tours/${slug}/questions`, { name: 'Ana', email: 'ana@example.com', question: 'Can children trek?' })).status, 201);
  assert.equal((await call('POST', `/api/tours/${slug}/questions`, { name: 'Ana', email: 'bad', question: 'x' })).status, 400);
  assert.equal((await call('GET', `/api/tours/${slug}`)).data.questions.length, 0);
  const q = (await call('GET', '/api/admin/questions', null, token)).data.find((x) => x.name === 'Ana');
  assert.equal(q.status, 'pending');
  assert.equal(q.tour_slug, slug);
  const stats = (await call('GET', '/api/admin/stats', null, token)).data;
  assert.equal(stats.pendingQuestions, 1);
  await call('POST', `/api/admin/questions/${q.id}/answer`, { answer: 'The minimum age is 15.' }, token);
  const shown = (await call('GET', `/api/tours/${slug}`)).data.questions;
  assert.equal(shown.length, 1);
  assert.equal(shown[0].answer, 'The minimum age is 15.');
  assert.equal(shown[0].email, undefined, 'asker emails are never public');
  await call('PATCH', `/api/admin/questions/${q.id}`, { status: 'hidden' }, token);
  assert.equal((await call('GET', `/api/tours/${slug}`)).data.questions.length, 0);
});

test('ratings appear on tours and the review breakdown adds up', async () => {
  const list = (await call('GET', '/api/tours')).data;
  const bwindi = list.find((t) => t.slug === 'bwindi-gorilla-trekking-3-days');
  assert.equal(bwindi.review_count, 1);
  assert.equal(bwindi.rating, 4);
  const detail = (await call('GET', '/api/tours/bwindi-gorilla-trekking-3-days')).data;
  assert.equal(detail.breakdown.reduce((a, b) => a + b.count, 0), detail.reviews.length);
});

test('home page video, team members and blog photos inside the story', async () => {
  const s = (await call('GET', '/api/site')).data.settings;
  assert.equal(s.hero_video, '/video/uganda-pearl-of-africa.mp4');
  assert.equal(s.hero_video_on, true);
  await call('PUT', '/api/admin/settings/site', { hero_video_on: false, team_members: [{ name: 'Okello Sam', role: 'Driver guide', photo: 'javascript:x' }, { name: '' }] }, token);
  const s2 = (await call('GET', '/api/site')).data.settings;
  assert.equal(s2.hero_video_on, false);
  assert.deepEqual(s2.team_members, [{ name: 'Okello Sam', role: 'Driver guide', photo: '', bio: '' }]);
  // only videos are accepted on the video upload
  const fd = new FormData();
  fd.append('video', new Blob(['not a video'], { type: 'text/plain' }), 'x.txt');
  const up = await fetch(`${base}/api/admin/upload-video`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
  assert.equal(up.status, 400);
  const p = await call('POST', '/api/admin/posts', { title: 'Inline', content: 'Hello there.\n\n![A falls](/img/photos/sipi-falls-view.jpg)\n\n## Next\n\nMore **text**.' }, token);
  assert.equal(p.data.excerpt.includes('!['), false, 'photo markup is not shown in the excerpt');
  assert.equal(p.data.excerpt.includes('**'), false);
  assert.ok((await call('GET', '/api/posts/photo-diary-sipi-falls-and-wagagai-peak')).data.content.includes('![On the summit'));
});

test('static pages are served', async () => {
  for (const p of ['/', '/tours.html', '/blog.html', '/post.html', '/contact.html', '/operators.html', '/about.html', '/destinations.html', '/vehicles.html', '/gallery.html', '/travel-guide.html', '/faq.html', '/payments.html', '/terms.html', '/quote.html', '/compare.html', '/visa.html', '/travel-facts.html', '/activities.html', '/robots.txt', '/sitemap.xml', '/wishlist.html', '/privacy.html', '/video/uganda-pearl-of-africa.mp4', '/img/photos/wagagai-peak.jpg', '/admin/login', '/admin/']) {
    const res = await fetch(base + p);
    assert.equal(res.status, 200, p);
  }
  assert.equal((await fetch(`${base}/nope`)).status, 404);
  const dash = await (await fetch(`${base}/admin/`)).text();
  assert.match(dash, /id="adminNav"/, '/admin/ must serve the dashboard, not the login page');
  assert.match(await (await fetch(`${base}/admin/login`)).text(), /id="loginForm"/);
});
