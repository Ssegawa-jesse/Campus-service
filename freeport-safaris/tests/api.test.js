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
process.env.DATABASE_URL = '';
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
  assert.equal(login.data.admin.name, 'Ssegawa Jesse');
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

test('static pages are served', async () => {
  for (const p of ['/', '/tours.html', '/blog.html', '/post.html', '/contact.html', '/admin/login', '/admin/']) {
    const res = await fetch(base + p);
    assert.equal(res.status, 200, p);
  }
  assert.equal((await fetch(`${base}/nope`)).status, 404);
  const dash = await (await fetch(`${base}/admin/`)).text();
  assert.match(dash, /id="adminNav"/, '/admin/ must serve the dashboard, not the login page');
  assert.match(await (await fetch(`${base}/admin/login`)).text(), /id="loginForm"/);
});
