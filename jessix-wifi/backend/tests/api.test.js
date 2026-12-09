/**
 * End-to-end API tests against a real PostgreSQL test database.
 * Uses TEST_DATABASE_URL (default postgres://jessix:jessix@localhost:5432/jessix_test).
 * The test database is wiped at the start of the run.
 */
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgres://jessix:jessix@localhost:5432/jessix_test';
process.env.PAYMENT_PROVIDER = 'simulator';
process.env.SIMULATOR_DELAY_SECONDS = '0';
process.env.SMS_PROVIDER = 'log';
process.env.TZ = 'Africa/Kampala';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const db = require('../src/db');
const { migrate } = require('../scripts/migrate');
const { seed } = require('../scripts/seed');
const { createApp } = require('../src/app');
const billing = require('../src/services/billing');
const { radiusDate, normalizePhone, detectNetwork } = require('../src/utils');

const app = createApp();
let admin; // bearer token
let vendorA;
let vendorB;
let vendorAId;
let siteA;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const auth = (token) => ({ Authorization: `Bearer ${token}` });

async function login(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  assert.equal(res.status, 200, res.text);
  return res.body.token;
}

async function radcheck(username) {
  const rows = await db.many('SELECT attribute, op, value FROM radcheck WHERE username = $1 ORDER BY attribute', [username]);
  return Object.fromEntries(rows.map((r) => [r.attribute, r.value]));
}

async function waitForPayment(reference) {
  for (let i = 0; i < 40; i += 1) {
    const res = await request(app).get(`/api/portal/pay/${reference}`);
    if (res.body.status !== 'pending') return res;
    await wait(50);
  }
  throw new Error('payment stayed pending');
}

before(async () => {
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await migrate();
  await seed();
  admin = await login('admin@jessix.local', 'ChangeMe123!');

  for (const [name, email, rate] of [
    ['Vendor A', 'a@vendor.test', 20],
    ['Vendor B', 'b@vendor.test', 10],
  ]) {
    const res = await request(app)
      .post('/api/admin/vendors')
      .set(auth(admin))
      .send({ name, commission_rate: rate, login_email: email, login_password: 'Password123', phone: '0772000111' });
    assert.equal(res.status, 201, res.text);
    if (name === 'Vendor A') vendorAId = res.body.id;
  }
  vendorA = await login('a@vendor.test', 'Password123');
  vendorB = await login('b@vendor.test', 'Password123');

  const site = await request(app)
    .post('/api/admin/sites')
    .set(auth(admin))
    .send({ code: 'Site-A', name: 'Site A', router_ip: '10.0.0.1', radius_secret: 'secret123', vendor_id: vendorAId });
  assert.equal(site.status, 201, site.text);
  siteA = site.body;
});

after(async () => {
  await db.pool.end();
});

test('utils: phone numbers, networks and RADIUS dates', () => {
  assert.equal(normalizePhone('0772 123 456'), '256772123456');
  assert.equal(normalizePhone('+256 752 123456'), '256752123456');
  assert.equal(normalizePhone('12345'), null);
  assert.equal(detectNetwork('256772123456'), 'MTN');
  assert.equal(detectNetwork('256701123456'), 'AIRTEL');
  assert.equal(radiusDate(new Date('2026-09-15T18:30:05Z'), 'Africa/Kampala'), '15 Sep 2026 21:30:05');
});

test('login rejects a wrong password and protects dashboards', async () => {
  const bad = await request(app).post('/api/auth/login').send({ email: 'admin@jessix.local', password: 'nope' });
  assert.equal(bad.status, 401);
  assert.equal((await request(app).get('/api/admin/stats')).status, 401);
  assert.equal((await request(app).get('/api/admin/stats').set(auth(vendorA))).status, 403);
  assert.equal((await request(app).get('/api/vendor/stats').set(auth(admin))).status, 403);
});

test('adding a site registers the router as a RADIUS client', async () => {
  assert.equal(siteA.code, 'site-a');
  const nas = await db.one('SELECT * FROM nas WHERE id = $1', [siteA.nas_id]);
  assert.equal(nas.nasname, '10.0.0.1');
  assert.equal(nas.secret, 'secret123');
});

test('portal lists active packages for a site', async () => {
  const res = await request(app).get('/api/portal/packages?site=site-a');
  assert.equal(res.status, 200);
  assert.equal(res.body.site.name, 'Site A');
  assert.equal(res.body.packages.length, 5);
  assert.equal(res.body.packages[0].duration, '1 hour');
  assert.equal((await request(app).get('/api/portal/packages?site=nowhere')).status, 404);
});

test('mobile money purchase creates a RADIUS account with the right expiry', async () => {
  const pay = await request(app)
    .post('/api/portal/pay')
    .send({ phone: '0772123456', package_id: 3, site: 'site-a', mac: 'AA:BB:CC:DD:EE:FF' });
  assert.equal(pay.status, 201, pay.text);
  assert.equal(pay.body.status, 'pending');

  const done = await waitForPayment(pay.body.reference);
  assert.equal(done.body.status, 'success');
  const { code } = done.body.access;
  assert.match(code, /^[A-Z0-9]{8}$/);

  const check = await radcheck(code);
  assert.equal(check['Cleartext-Password'], code);
  assert.equal(check['Simultaneous-Use'], '1');
  const sub = await db.one('SELECT * FROM subscriptions WHERE username = $1', [code]);
  assert.equal(check.Expiration, radiusDate(sub.expires_at, 'Africa/Kampala'));
  const hours = (new Date(sub.expires_at) - new Date(sub.activated_at)) / 3600000;
  assert.ok(Math.abs(hours - 24) < 0.01);

  const tx = await db.one('SELECT * FROM transactions WHERE reference = $1', [pay.body.reference]);
  assert.equal(tx.network, 'MTN');
  assert.equal(tx.vendor_id, vendorAId); // site belongs to Vendor A
  assert.equal(tx.vendor_commission, 400); // 20% of 2000

  // completing twice (webhook + polling) must not create a second account
  await billing.completePayment(pay.body.reference);
  const count = await db.one('SELECT COUNT(*)::int AS n FROM subscriptions');
  assert.equal(count.n, 1);

  const status = await request(app).post('/api/portal/check').send({ code });
  assert.equal(status.body.status, 'active');
  assert.ok(status.body.remaining_seconds > 86000);
});

test('declined and invalid mobile money payments do not give access', async () => {
  const pay = await request(app).post('/api/portal/pay').send({ phone: '0772123000', package_id: 1 });
  assert.equal(pay.status, 201);
  const done = await waitForPayment(pay.body.reference);
  assert.equal(done.body.status, 'failed');
  assert.equal(done.body.access, undefined);

  const bad = await request(app).post('/api/portal/pay').send({ phone: '123', package_id: 1 });
  assert.equal(bad.status, 400);
});

test('underpaid mobile money payment is marked failed', async () => {
  const tx = await billing.startMobileMoneyPurchase({ phone: '256772555555', network: 'MTN', packageId: 2, provider: 'simulator' });
  const result = await billing.completePayment(tx.reference, { amountPaid: 10 });
  assert.equal(result.status, 'failed');
  assert.equal(result.subscription_id, null);
});

test('vendor vouchers: generate, redeem once, cancel', async () => {
  const gen = await request(app).post('/api/vendor/vouchers/generate').set(auth(vendorA)).send({ package_id: 1, quantity: 3 });
  assert.equal(gen.status, 201, gen.text);
  assert.equal(gen.body.vouchers.length, 3);
  const [v1, v2] = gen.body.vouchers;

  const redeem = await request(app).post('/api/portal/voucher').send({ code: v1.code.toLowerCase(), site: 'site-a' });
  assert.equal(redeem.status, 200, redeem.text);
  assert.equal(redeem.body.access.code, v1.code);
  assert.equal((await radcheck(v1.code))['Cleartext-Password'], v1.code);

  // Using it again while still valid just returns the same login
  const again = await request(app).post('/api/portal/voucher').send({ code: v1.code });
  assert.equal(again.body.access.reused, true);
  const vtx = await db.many(`SELECT * FROM transactions WHERE voucher_id = $1`, [v1.id]);
  assert.equal(vtx.length, 1);
  assert.equal(vtx[0].method, 'voucher');
  assert.equal(vtx[0].vendor_commission, 100); // 20% of 500

  // Vendor B cannot cancel Vendor A's voucher; Vendor A can
  assert.equal((await request(app).post(`/api/vendor/vouchers/${v2.id}/void`).set(auth(vendorB))).status, 400);
  assert.equal((await request(app).post(`/api/vendor/vouchers/${v2.id}/void`).set(auth(vendorA))).status, 200);
  assert.equal((await request(app).post('/api/portal/voucher').send({ code: v2.code })).status, 410);
  assert.equal((await request(app).post('/api/portal/voucher').send({ code: 'NOTAREAL' })).status, 404);

  const list = await request(app).get('/api/vendor/vouchers?status=unused').set(auth(vendorA));
  assert.equal(list.body.total, 1);
  const listB = await request(app).get('/api/vendor/vouchers').set(auth(vendorB));
  assert.equal(listB.body.total, 0);
});

test('vendor cash sale activates access immediately and only on own sites', async () => {
  const sale = await request(app)
    .post('/api/vendor/sales/cash')
    .set(auth(vendorA))
    .send({ package_id: 2, site_id: siteA.id, phone: '0701999888', name: 'Okello' });
  assert.equal(sale.status, 201, sale.text);
  assert.equal(sale.body.amount, 1000);
  assert.ok((await radcheck(sale.body.code))['Cleartext-Password']);

  const other = await request(app).post('/api/vendor/sales/cash').set(auth(vendorB)).send({ package_id: 2, site_id: siteA.id });
  assert.equal(other.status, 403);

  const txB = await request(app).get('/api/vendor/transactions').set(auth(vendorB));
  assert.equal(txB.body.total, 0);
});

test('vendor balance follows commissions and settlements', async () => {
  // Vendor A: mobile money 2000 (commission 400), voucher 500 (commission 100), cash 1000 (commission 200)
  // Jessix owes 400; vendor owes (500-100) + (1000-200) = 1200  => balance -800
  let acct = (await request(app).get('/api/vendor/account').set(auth(vendorA))).body.account;
  assert.equal(acct.total_sales, 3500);
  assert.equal(acct.total_commission, 700);
  assert.equal(acct.balance, -800);

  const st = await request(app)
    .post('/api/admin/settlements')
    .set(auth(admin))
    .send({ vendor_id: vendorAId, type: 'remittance', amount: 800, note: 'Cash handed over' });
  assert.equal(st.status, 201, st.text);
  assert.equal(st.body.account.balance, 0);
  acct = (await request(app).get('/api/vendor/account').set(auth(vendorA))).body;
  assert.equal(acct.account.summary, 'Settled');
  assert.equal(acct.settlements.length, 1);
});

test('admin can disable an access code', async () => {
  const sub = await db.one(`SELECT * FROM subscriptions WHERE source = 'cash' LIMIT 1`);
  const res = await request(app).post(`/api/admin/subscriptions/${sub.id}/disable`).set(auth(admin));
  assert.equal(res.status, 200, res.text);
  assert.deepEqual(await radcheck(sub.username), { 'Auth-Type': 'Reject' });
  const check = await request(app).post('/api/portal/check').send({ code: sub.username });
  assert.equal(check.body.status, 'disabled');
});

test('expiry job marks finished subscriptions as expired', async () => {
  const sub = await db.one(`SELECT * FROM subscriptions WHERE source = 'voucher' LIMIT 1`);
  await db.query(`UPDATE subscriptions SET expires_at = now() - interval '1 minute' WHERE id = $1`, [sub.id]);
  assert.ok((await billing.expireSubscriptions()) >= 1);
  const after = await db.one('SELECT status FROM subscriptions WHERE id = $1', [sub.id]);
  assert.equal(after.status, 'expired');
  const redeem = await request(app).post('/api/portal/voucher').send({ code: sub.username });
  assert.equal(redeem.status, 410);
});

test('admin dashboard stats and lists', async () => {
  const stats = await request(app).get('/api/admin/stats').set(auth(admin));
  assert.equal(stats.status, 200);
  assert.equal(stats.body.revenue_all_time, 3500);
  assert.equal(stats.body.daily.length, 14);
  assert.equal(stats.body.vendors, 2);

  const tx = await request(app).get('/api/admin/transactions?status=success').set(auth(admin));
  assert.equal(tx.body.total, 3);
  assert.equal(tx.body.revenue, 3500);

  const customers = await request(app).get('/api/admin/customers?search=0701').set(auth(admin));
  assert.equal(customers.status, 200);

  const vendors = await request(app).get('/api/admin/vendors').set(auth(admin));
  assert.equal(vendors.body.length, 2);
  assert.ok('balance' in vendors.body[0].account);
});

test('packages: validation, create and keep packages that have sales', async () => {
  const bad = await request(app).post('/api/admin/packages').set(auth(admin)).send({ name: 'X', duration_minutes: 0, price: 10 });
  assert.equal(bad.status, 400);
  const ok = await request(app)
    .post('/api/admin/packages')
    .set(auth(admin))
    .send({ name: 'Night', duration_minutes: 480, price: 700, rate_limit: '5M/5M' });
  assert.equal(ok.status, 201, ok.text);
  assert.equal((await request(app).delete(`/api/admin/packages/${ok.body.id}`).set(auth(admin))).status, 200);
  assert.equal((await request(app).delete('/api/admin/packages/3').set(auth(admin))).status, 409);
});

test('suspending a vendor locks their dashboard', async () => {
  const v = await db.one(`SELECT vendor_id FROM staff_users WHERE email = 'b@vendor.test'`);
  await request(app).patch(`/api/admin/vendors/${v.vendor_id}`).set(auth(admin)).send({ status: 'suspended' }).expect(200);
  assert.equal((await request(app).get('/api/vendor/stats').set(auth(vendorB))).status, 403);
  assert.equal((await request(app).post('/api/auth/login').send({ email: 'b@vendor.test', password: 'Password123' })).status, 403);
});
