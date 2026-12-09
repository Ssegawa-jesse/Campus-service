/** Administrator API: everything across all vendors and sites. */
const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const db = require('../db');
const billing = require('../services/billing');
const radius = require('../services/radius');
const reports = require('../services/reports');
const payments = require('../services/payments');
const { authenticate, requireRole } = require('../middleware/auth');
const { body } = require('../middleware/validate');
const { HttpError, paging, normalizePhone } = require('../utils');

const router = express.Router();
router.use(authenticate, requireRole('admin'));

const id = (req) => {
  const n = Number(req.params.id);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(400, 'Invalid id');
  return n;
};
const optionalPhone = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v, ctx) => {
    if (!v) return null;
    const p = normalizePhone(v);
    if (!p) ctx.addIssue({ code: 'custom', message: 'Enter a valid Ugandan phone number' });
    return p;
  });

// ------------------------------------------------------------------ Overview
router.get('/stats', async (_req, res) => res.json(await reports.dashboardStats()));

// ------------------------------------------------------------------ Vendors
const vendorFields = {
  name: z.string().trim().min(2),
  business_name: z.string().trim().optional().nullable(),
  phone: optionalPhone,
  email: z.string().trim().email().optional().nullable().or(z.literal('')),
  commission_rate: z.coerce.number().min(0).max(100),
};

router.get('/vendors', async (_req, res) => {
  const vendors = await db.many(
    `SELECT v.*,
            (SELECT COUNT(*) FROM sites s WHERE s.vendor_id = v.id) AS sites,
            (SELECT u.email FROM staff_users u WHERE u.vendor_id = v.id ORDER BY u.id LIMIT 1) AS login_email
       FROM vendors v ORDER BY v.name`,
  );
  for (const v of vendors) {
    v.sites = Number(v.sites);
    v.account = await billing.vendorBalance(v.id);
  }
  res.json(vendors);
});

router.get('/vendors/:id', async (req, res) => {
  const vendor = await db.one('SELECT * FROM vendors WHERE id = $1', [id(req)]);
  if (!vendor) throw new HttpError(404, 'Vendor not found');
  const [users, sites, account] = await Promise.all([
    db.many('SELECT id, name, email, phone, active, last_login_at FROM staff_users WHERE vendor_id = $1 ORDER BY id', [vendor.id]),
    db.many('SELECT * FROM sites WHERE vendor_id = $1 ORDER BY name', [vendor.id]),
    billing.vendorBalance(vendor.id),
  ]);
  res.json({ ...vendor, users, sites, account });
});

router.post(
  '/vendors',
  body(
    z.object({
      ...vendorFields,
      login_email: z.string().trim().toLowerCase().email(),
      login_password: z.string().min(8, 'must be at least 8 characters'),
    }),
  ),
  async (req, res) => {
    const b = req.body;
    const vendor = await db.transaction(async (client) => {
      const v = await db.one(
        `INSERT INTO vendors (name, business_name, phone, email, commission_rate)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [b.name, b.business_name || null, b.phone, b.email || null, b.commission_rate],
        client,
      );
      await db.query(
        `INSERT INTO staff_users (name, email, phone, password_hash, role, vendor_id)
         VALUES ($1, $2, $3, $4, 'vendor', $5)`,
        [b.name, b.login_email, b.phone, await bcrypt.hash(b.login_password, 10), v.id],
        client,
      );
      return v;
    });
    res.status(201).json(vendor);
  },
);

router.patch(
  '/vendors/:id',
  body(z.object({ ...vendorFields, status: z.enum(['active', 'suspended']) }).partial()),
  async (req, res) => {
    const vendor = await db.one('SELECT * FROM vendors WHERE id = $1', [id(req)]);
    if (!vendor) throw new HttpError(404, 'Vendor not found');
    const next = { ...vendor, ...req.body };
    const updated = await db.one(
      `UPDATE vendors SET name = $2, business_name = $3, phone = $4, email = $5, commission_rate = $6, status = $7
       WHERE id = $1 RETURNING *`,
      [vendor.id, next.name, next.business_name || null, next.phone || null, next.email || null, next.commission_rate, next.status],
    );
    res.json(updated);
  },
);

router.post(
  '/vendors/:id/users',
  body(
    z.object({
      name: z.string().trim().min(2),
      email: z.string().trim().toLowerCase().email(),
      phone: optionalPhone,
      password: z.string().min(8, 'must be at least 8 characters'),
    }),
  ),
  async (req, res) => {
    const vendor = await db.one('SELECT id FROM vendors WHERE id = $1', [id(req)]);
    if (!vendor) throw new HttpError(404, 'Vendor not found');
    const user = await db.one(
      `INSERT INTO staff_users (name, email, phone, password_hash, role, vendor_id)
       VALUES ($1, $2, $3, $4, 'vendor', $5) RETURNING id, name, email, phone, active`,
      [req.body.name, req.body.email, req.body.phone, await bcrypt.hash(req.body.password, 10), vendor.id],
    );
    res.status(201).json(user);
  },
);

// ------------------------------------------------------------------ Staff logins (admins + vendor users)
router.get('/users', async (_req, res) => {
  res.json(
    await db.many(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.active, u.last_login_at, v.name AS vendor_name
         FROM staff_users u LEFT JOIN vendors v ON v.id = u.vendor_id ORDER BY u.role, u.name`,
    ),
  );
});

router.post(
  '/users',
  body(
    z.object({
      name: z.string().trim().min(2),
      email: z.string().trim().toLowerCase().email(),
      phone: optionalPhone,
      password: z.string().min(8, 'must be at least 8 characters'),
    }),
  ),
  async (req, res) => {
    const user = await db.one(
      `INSERT INTO staff_users (name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'admin') RETURNING id, name, email, phone, role, active`,
      [req.body.name, req.body.email, req.body.phone, await bcrypt.hash(req.body.password, 10)],
    );
    res.status(201).json(user);
  },
);

router.patch(
  '/users/:id',
  body(z.object({ active: z.boolean().optional(), password: z.string().min(8).optional() })),
  async (req, res) => {
    const userId = id(req);
    if (userId === req.user.id && req.body.active === false) throw new HttpError(400, 'You cannot disable your own account');
    const user = await db.one('SELECT * FROM staff_users WHERE id = $1', [userId]);
    if (!user) throw new HttpError(404, 'User not found');
    const hash = req.body.password ? await bcrypt.hash(req.body.password, 10) : user.password_hash;
    const active = req.body.active ?? user.active;
    const updated = await db.one(
      `UPDATE staff_users SET active = $2, password_hash = $3 WHERE id = $1
       RETURNING id, name, email, role, active`,
      [userId, active, hash],
    );
    res.json(updated);
  },
);

// ------------------------------------------------------------------ Sites (MikroTik routers)
const siteFields = {
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{2,40}$/, 'use 2-40 letters, numbers or dashes'),
  name: z.string().trim().min(2),
  location: z.string().trim().optional().nullable(),
  vendor_id: z.coerce.number().int().positive().optional().nullable(),
  router_ip: z.string().trim().regex(/^(\d{1,3}\.){3}\d{1,3}$/, 'must be an IPv4 address'),
  radius_secret: z.string().min(6, 'must be at least 6 characters'),
  status: z.enum(['active', 'disabled']),
};

router.get('/sites', async (_req, res) => {
  res.json(
    await db.many(
      `SELECT s.*, v.name AS vendor_name, n.secret AS radius_secret,
              (SELECT COUNT(*)::int FROM radacct a WHERE host(a.nasipaddress) = s.router_ip AND a.acctstoptime IS NULL) AS online
         FROM sites s LEFT JOIN vendors v ON v.id = s.vendor_id LEFT JOIN nas n ON n.id = s.nas_id
        ORDER BY s.name`,
    ),
  );
});

router.post('/sites', body(z.object({ ...siteFields, status: siteFields.status.optional() })), async (req, res) => {
  const b = req.body;
  const site = await db.transaction(async (client) => {
    const nasId = await radius.upsertNas(client, {
      ip: b.router_ip,
      shortname: b.code,
      secret: b.radius_secret,
      description: b.name,
    });
    return db.one(
      `INSERT INTO sites (code, name, location, vendor_id, nas_id, router_ip, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [b.code, b.name, b.location || null, b.vendor_id || null, nasId, b.router_ip, b.status || 'active'],
      client,
    );
  });
  res.status(201).json({
    ...site,
    note: 'Restart FreeRADIUS so it loads the new router from the nas table.',
  });
});

router.patch('/sites/:id', body(z.object(siteFields).partial()), async (req, res) => {
  const site = await db.one('SELECT * FROM sites WHERE id = $1', [id(req)]);
  if (!site) throw new HttpError(404, 'Site not found');
  const next = { ...site, ...req.body };
  const updated = await db.transaction(async (client) => {
    const nasId = await radius.upsertNas(client, {
      nasId: site.nas_id,
      ip: next.router_ip,
      shortname: next.code,
      secret: req.body.radius_secret,
      description: next.name,
    });
    return db.one(
      `UPDATE sites SET code = $2, name = $3, location = $4, vendor_id = $5, router_ip = $6, status = $7, nas_id = $8
       WHERE id = $1 RETURNING *`,
      [site.id, next.code, next.name, next.location || null, next.vendor_id || null, next.router_ip, next.status, nasId],
      client,
    );
  });
  res.json(updated);
});

router.delete('/sites/:id', async (req, res) => {
  const site = await db.one('SELECT * FROM sites WHERE id = $1', [id(req)]);
  if (!site) throw new HttpError(404, 'Site not found');
  await db.transaction(async (client) => {
    await db.query('DELETE FROM sites WHERE id = $1', [site.id], client);
    if (site.nas_id) await db.query('DELETE FROM nas WHERE id = $1', [site.nas_id], client);
  });
  res.json({ ok: true });
});

// ------------------------------------------------------------------ Packages
const packageFields = {
  name: z.string().trim().min(2),
  description: z.string().trim().optional().nullable(),
  duration_minutes: z.coerce.number().int().positive(),
  price: z.coerce.number().int().min(0),
  devices: z.coerce.number().int().min(1).max(20),
  rate_limit: z
    .string()
    .trim()
    .regex(/^\d+[kKmM]?\/\d+[kKmM]?$/, 'use MikroTik format like 2M/2M')
    .optional()
    .nullable()
    .or(z.literal('')),
  active: z.boolean(),
  sort_order: z.coerce.number().int(),
};

router.get('/packages', async (_req, res) => {
  res.json(
    await db.many(
      `SELECT p.*, (SELECT COUNT(*)::int FROM transactions t WHERE t.package_id = p.id AND t.status = 'success') AS sales
         FROM packages p ORDER BY p.sort_order, p.price`,
    ),
  );
});

router.post(
  '/packages',
  body(
    z.object({
      ...packageFields,
      devices: packageFields.devices.default(1),
      active: packageFields.active.default(true),
      sort_order: packageFields.sort_order.default(0),
    }),
  ),
  async (req, res) => {
    const b = req.body;
    const pkg = await db.one(
      `INSERT INTO packages (name, description, duration_minutes, price, devices, rate_limit, active, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [b.name, b.description || null, b.duration_minutes, b.price, b.devices, b.rate_limit || null, b.active, b.sort_order],
    );
    res.status(201).json(pkg);
  },
);

router.patch('/packages/:id', body(z.object(packageFields).partial()), async (req, res) => {
  const pkg = await db.one('SELECT * FROM packages WHERE id = $1', [id(req)]);
  if (!pkg) throw new HttpError(404, 'Package not found');
  const n = { ...pkg, ...req.body };
  const updated = await db.one(
    `UPDATE packages SET name = $2, description = $3, duration_minutes = $4, price = $5, devices = $6,
            rate_limit = $7, active = $8, sort_order = $9 WHERE id = $1 RETURNING *`,
    [pkg.id, n.name, n.description || null, n.duration_minutes, n.price, n.devices, n.rate_limit || null, n.active, n.sort_order],
  );
  res.json(updated);
});

router.delete('/packages/:id', async (req, res) => {
  // Packages with sales are kept for history; the 23503 error handler explains why.
  await db.query('DELETE FROM packages WHERE id = $1', [id(req)]);
  res.json({ ok: true });
});

// ------------------------------------------------------------------ Customers
router.get('/customers', async (req, res) => {
  const pg = paging(req.query);
  const params = [];
  let where = 'true';
  if (req.query.search) {
    params.push(`%${req.query.search}%`);
    where = `(c.phone ILIKE $1 OR c.name ILIKE $1)`;
  }
  const total = await db.one(`SELECT COUNT(*)::int AS count FROM customers c WHERE ${where}`, params);
  params.push(pg.limit, pg.offset);
  const rows = await db.many(
    `SELECT c.*,
            (SELECT COUNT(*)::int FROM transactions t WHERE t.customer_id = c.id AND t.status = 'success') AS purchases,
            (SELECT COALESCE(SUM(amount), 0) FROM transactions t WHERE t.customer_id = c.id AND t.status = 'success') AS total_spent,
            (SELECT MAX(created_at) FROM transactions t WHERE t.customer_id = c.id) AS last_purchase_at,
            EXISTS (SELECT 1 FROM subscriptions s WHERE s.customer_id = c.id AND s.status = 'active' AND s.expires_at > now()) AS has_active
       FROM customers c WHERE ${where}
      ORDER BY last_purchase_at DESC NULLS LAST, c.id DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  res.json({ total: total.count, rows });
});

router.patch(
  '/customers/:id',
  body(z.object({ name: z.string().trim().max(100).nullable() })),
  async (req, res) => {
    const c = await db.one('UPDATE customers SET name = $2 WHERE id = $1 RETURNING *', [id(req), req.body.name || null]);
    if (!c) throw new HttpError(404, 'Customer not found');
    res.json(c);
  },
);

// ------------------------------------------------------------------ Transactions
router.get('/transactions', async (req, res) => {
  const pg = paging(req.query);
  res.json(await reports.listTransactions(req.query, null, pg));
});

/** Ask the payment provider again about a pending mobile money payment. */
router.post('/transactions/:reference/recheck', async (req, res) => {
  const tx = await db.one('SELECT * FROM transactions WHERE reference = $1', [req.params.reference]);
  if (!tx) throw new HttpError(404, 'Transaction not found');
  if (tx.status !== 'pending') return res.json(tx);
  const provider = payments.getProvider();
  if (provider.name !== tx.provider) throw new HttpError(400, `This payment was made with ${tx.provider}`);
  res.json(await payments.applyOutcome(tx, await provider.check(tx)));
});

const cashSale = z.object({
  package_id: z.coerce.number().int().positive(),
  site_id: z.coerce.number().int().positive().optional().nullable(),
  vendor_id: z.coerce.number().int().positive().optional().nullable(),
  phone: optionalPhone,
  name: z.string().trim().max(100).optional().nullable(),
});

router.post('/sales/cash', body(cashSale), async (req, res) => {
  const b = req.body;
  res.status(201).json(
    await billing.recordCashSale({
      vendorId: b.vendor_id || null,
      siteId: b.site_id || null,
      packageId: b.package_id,
      phone: b.phone,
      name: b.name,
      staffId: req.user.id,
    }),
  );
});

// ------------------------------------------------------------------ Subscriptions (access codes)
router.get('/subscriptions', async (req, res) => {
  res.json(await reports.listSubscriptions(req.query, null, paging(req.query)));
});

/** Free access granted by an admin (compensation, staff, testing). No money is recorded. */
router.post(
  '/subscriptions',
  body(z.object({ package_id: z.coerce.number().int().positive(), phone: optionalPhone, site_id: z.coerce.number().int().positive().optional().nullable() })),
  async (req, res) => {
    const result = await db.transaction(async (client) => {
      const pkg = await db.one('SELECT * FROM packages WHERE id = $1', [req.body.package_id], client);
      if (!pkg) throw new HttpError(404, 'Package not found');
      const customer = await billing.getOrCreateCustomer(client, req.body.phone);
      const sub = await billing.createAccess(client, {
        pkg,
        customerId: customer ? customer.id : null,
        siteId: req.body.site_id || null,
        source: 'admin',
      });
      return billing.accessView(sub, pkg);
    });
    res.status(201).json(result);
  },
);

router.post('/subscriptions/:id/disable', async (req, res) => {
  res.json(await billing.disableSubscription(id(req)));
});

// ------------------------------------------------------------------ Vouchers
router.get('/vouchers', async (req, res) => {
  res.json(await reports.listVouchers(req.query, null, paging(req.query, 100)));
});

router.get('/voucher-batches', async (_req, res) => {
  res.json(
    await db.many(
      `SELECT b.*, p.name AS package_name, v.name AS vendor_name,
              (SELECT COUNT(*)::int FROM vouchers vo WHERE vo.batch_id = b.id AND vo.status = 'used') AS used
         FROM voucher_batches b JOIN packages p ON p.id = b.package_id LEFT JOIN vendors v ON v.id = b.vendor_id
        ORDER BY b.created_at DESC LIMIT 200`,
    ),
  );
});

router.post(
  '/vouchers/generate',
  body(
    z.object({
      vendor_id: z.coerce.number().int().positive().optional().nullable(),
      package_id: z.coerce.number().int().positive(),
      quantity: z.coerce.number().int().min(1).max(500),
      note: z.string().trim().max(200).optional().nullable(),
    }),
  ),
  async (req, res) => {
    const b = req.body;
    if (b.vendor_id && !(await db.one('SELECT id FROM vendors WHERE id = $1', [b.vendor_id]))) {
      throw new HttpError(404, 'Vendor not found');
    }
    res.status(201).json(
      await billing.generateVouchers({ vendorId: b.vendor_id || null, packageId: b.package_id, quantity: b.quantity, note: b.note, staffId: req.user.id }),
    );
  },
);

router.post('/vouchers/:id/void', async (req, res) => {
  const v = await db.one(`UPDATE vouchers SET status = 'void' WHERE id = $1 AND status = 'unused' RETURNING *`, [id(req)]);
  if (!v) throw new HttpError(400, 'Only unused vouchers can be cancelled');
  res.json(v);
});

// ------------------------------------------------------------------ Online sessions
router.get('/sessions', async (_req, res) => res.json(await reports.onlineSessions()));

router.post('/sessions/:id/disconnect', async (req, res) => {
  const s = await db.one(
    `SELECT a.username, a.acctsessionid, host(a.nasipaddress) AS nas_ip, n.secret
       FROM radacct a LEFT JOIN nas n ON n.nasname = host(a.nasipaddress) WHERE a.radacctid = $1`,
    [id(req)],
  );
  if (!s) throw new HttpError(404, 'Session not found');
  if (!s.secret) throw new HttpError(400, 'This router is not registered as a site');
  const ok = await radius.disconnectSession({ nasIp: s.nas_ip, secret: s.secret, username: s.username, sessionId: s.acctsessionid });
  if (!ok) throw new HttpError(502, 'The router did not confirm the disconnect. Check that RADIUS incoming is enabled on it.');
  res.json({ ok: true });
});

// ------------------------------------------------------------------ Vendor settlements
router.get('/settlements', async (req, res) => {
  res.json(await reports.listSettlements(req.query.vendor_id ? Number(req.query.vendor_id) : null));
});

router.post(
  '/settlements',
  body(
    z.object({
      vendor_id: z.coerce.number().int().positive(),
      type: z.enum(['payout', 'remittance']),
      amount: z.coerce.number().int().positive(),
      note: z.string().trim().max(200).optional().nullable(),
    }),
  ),
  async (req, res) => {
    const b = req.body;
    if (!(await db.one('SELECT id FROM vendors WHERE id = $1', [b.vendor_id]))) throw new HttpError(404, 'Vendor not found');
    const st = await db.one(
      `INSERT INTO settlements (vendor_id, type, amount, note, recorded_by) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [b.vendor_id, b.type, b.amount, b.note || null, req.user.id],
    );
    res.status(201).json({ settlement: st, account: await billing.vendorBalance(b.vendor_id) });
  },
);

module.exports = router;
