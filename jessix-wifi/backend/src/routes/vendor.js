/** Vendor API: a vendor only ever sees their own sites, sales, vouchers and money. */
const express = require('express');
const { z } = require('zod');
const db = require('../db');
const billing = require('../services/billing');
const reports = require('../services/reports');
const { authenticate, requireRole } = require('../middleware/auth');
const { body } = require('../middleware/validate');
const { HttpError, paging, normalizePhone, formatDuration } = require('../utils');

const router = express.Router();
router.use(authenticate, requireRole('vendor'));

const vid = (req) => req.user.vendor_id;

router.get('/stats', async (req, res) => {
  const [stats, account] = await Promise.all([reports.dashboardStats(vid(req)), billing.vendorBalance(vid(req))]);
  res.json({ ...stats, account });
});

router.get('/profile', async (req, res) => {
  res.json(await db.one('SELECT id, name, business_name, phone, email, commission_rate, status FROM vendors WHERE id = $1', [vid(req)]));
});

router.get('/sites', async (req, res) => {
  res.json(
    await db.many(
      `SELECT s.id, s.code, s.name, s.location, s.router_ip, s.status,
              (SELECT COUNT(*)::int FROM radacct a WHERE host(a.nasipaddress) = s.router_ip AND a.acctstoptime IS NULL) AS online
         FROM sites s WHERE s.vendor_id = $1 ORDER BY s.name`,
      [vid(req)],
    ),
  );
});

router.get('/packages', async (_req, res) => {
  const rows = await db.many(
    'SELECT id, name, description, duration_minutes, price, devices FROM packages WHERE active ORDER BY sort_order, price',
  );
  res.json(rows.map((p) => ({ ...p, duration: formatDuration(p.duration_minutes) })));
});

router.post(
  '/sales/cash',
  body(
    z.object({
      package_id: z.coerce.number().int().positive(),
      site_id: z.coerce.number().int().positive().optional().nullable(),
      phone: z.string().trim().optional().nullable(),
      name: z.string().trim().max(100).optional().nullable(),
    }),
  ),
  async (req, res) => {
    let phone = null;
    if (req.body.phone) {
      phone = normalizePhone(req.body.phone);
      if (!phone) throw new HttpError(400, 'Enter a valid Ugandan phone number');
    }
    res.status(201).json(
      await billing.recordCashSale({
        vendorId: vid(req),
        siteId: req.body.site_id || null,
        packageId: req.body.package_id,
        phone,
        name: req.body.name,
        staffId: req.user.id,
      }),
    );
  },
);

router.get('/transactions', async (req, res) => {
  res.json(await reports.listTransactions(req.query, vid(req), paging(req.query)));
});

router.get('/subscriptions', async (req, res) => {
  res.json(await reports.listSubscriptions(req.query, vid(req), paging(req.query)));
});

router.post('/subscriptions/:id/disable', async (req, res) => {
  const sub = await db.one('SELECT id FROM subscriptions WHERE id = $1 AND vendor_id = $2', [Number(req.params.id), vid(req)]);
  if (!sub) throw new HttpError(404, 'Access code not found');
  res.json(await billing.disableSubscription(sub.id));
});

router.get('/vouchers', async (req, res) => {
  res.json(await reports.listVouchers(req.query, vid(req), paging(req.query, 100)));
});

router.get('/voucher-batches', async (req, res) => {
  res.json(
    await db.many(
      `SELECT b.*, p.name AS package_name,
              (SELECT COUNT(*)::int FROM vouchers vo WHERE vo.batch_id = b.id AND vo.status = 'used') AS used
         FROM voucher_batches b JOIN packages p ON p.id = b.package_id
        WHERE b.vendor_id = $1 ORDER BY b.created_at DESC LIMIT 200`,
      [vid(req)],
    ),
  );
});

router.post(
  '/vouchers/generate',
  body(
    z.object({
      package_id: z.coerce.number().int().positive(),
      quantity: z.coerce.number().int().min(1).max(500),
      note: z.string().trim().max(200).optional().nullable(),
    }),
  ),
  async (req, res) => {
    res.status(201).json(
      await billing.generateVouchers({
        vendorId: vid(req),
        packageId: req.body.package_id,
        quantity: req.body.quantity,
        note: req.body.note,
        staffId: req.user.id,
      }),
    );
  },
);

router.post('/vouchers/:id/void', async (req, res) => {
  const v = await db.one(
    `UPDATE vouchers SET status = 'void' WHERE id = $1 AND vendor_id = $2 AND status = 'unused' RETURNING *`,
    [Number(req.params.id), vid(req)],
  );
  if (!v) throw new HttpError(400, 'Only your own unused vouchers can be cancelled');
  res.json(v);
});

router.get('/sessions', async (req, res) => res.json(await reports.onlineSessions(vid(req))));

router.get('/account', async (req, res) => {
  const [account, settlements] = await Promise.all([billing.vendorBalance(vid(req)), reports.listSettlements(vid(req))]);
  res.json({ account, settlements });
});

module.exports = router;
