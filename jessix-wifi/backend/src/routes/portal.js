/**
 * Public API used by the customer portal (the hotspot login page).
 * No login needed; protected by rate limits and unguessable references.
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const db = require('../db');
const config = require('../config');
const billing = require('../services/billing');
const payments = require('../services/payments');
const { body } = require('../middleware/validate');
const { HttpError, normalizePhone, detectNetwork, formatDuration } = require('../utils');

const router = express.Router();

router.use(rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false }));
// Stricter limit for guessing voucher / access codes
const codeLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });

async function findSite(code) {
  if (!code) return null;
  const site = await db.one(`SELECT * FROM sites WHERE code = $1 AND status = 'active'`, [String(code).toLowerCase()]);
  if (!site) throw new HttpError(404, 'This hotspot is not registered with Jessix WiFi');
  return site;
}

const macField = z.string().trim().max(32).optional().nullable();

router.get('/packages', async (req, res) => {
  const site = await findSite(req.query.site);
  const packages = await db.many(
    `SELECT id, name, description, duration_minutes, price, devices FROM packages
      WHERE active ORDER BY sort_order, price`,
  );
  res.json({
    site: site ? { code: site.code, name: site.name, location: site.location } : null,
    test_mode: config.payments.provider === 'simulator',
    packages: packages.map((p) => ({ ...p, duration: formatDuration(p.duration_minutes) })),
  });
});

router.post(
  '/pay',
  body(
    z.object({
      phone: z.string().min(9),
      network: z.enum(['MTN', 'AIRTEL']).optional(),
      package_id: z.coerce.number().int().positive(),
      site: z.string().max(64).optional().nullable(),
      mac: macField,
    }),
  ),
  async (req, res) => {
    const phone = normalizePhone(req.body.phone);
    if (!phone) throw new HttpError(400, 'Enter a valid MTN or Airtel number, e.g. 0772123456');
    const network = req.body.network || detectNetwork(phone);
    if (!network) throw new HttpError(400, 'Choose MTN or Airtel for this number');
    const site = await findSite(req.body.site);
    const provider = payments.getProvider();
    const tx = await billing.startMobileMoneyPurchase({
      phone,
      network,
      packageId: req.body.package_id,
      site,
      mac: req.body.mac,
      provider: provider.name,
    });
    try {
      const started = await provider.charge(tx);
      if (started.providerRef) {
        await db.query('UPDATE transactions SET provider_ref = $2 WHERE id = $1', [tx.id, started.providerRef]);
      }
      res.status(201).json({
        reference: tx.reference,
        status: 'pending',
        amount: tx.amount,
        message: started.message,
        redirect: started.redirect || null,
      });
    } catch (err) {
      await billing.failPayment(tx.reference, err.message);
      throw new HttpError(502, `Could not start the Mobile Money payment: ${err.message}`);
    }
  },
);

/** The portal polls this until the payment succeeds or fails. */
router.get('/pay/:reference', async (req, res) => {
  let tx = await db.one('SELECT * FROM transactions WHERE reference = $1 AND method = $2', [
    req.params.reference,
    'mobile_money',
  ]);
  if (!tx) throw new HttpError(404, 'Payment not found');
  if (tx.status === 'pending') {
    const provider = payments.getProvider();
    if (provider.name === tx.provider) {
      const result = await provider.check(tx).catch((err) => {
        console.error('[payments] status check failed:', err.message);
        return null;
      });
      tx = await payments.applyOutcome(tx, result);
    }
  }
  const out = { reference: tx.reference, status: tx.status, amount: tx.amount };
  if (tx.status === 'failed') out.message = tx.failure_reason || 'Payment failed';
  if (tx.status === 'success') {
    const sub = await db.one('SELECT * FROM subscriptions WHERE id = $1', [tx.subscription_id]);
    const pkg = await db.one('SELECT name FROM packages WHERE id = $1', [tx.package_id]);
    out.access = billing.accessView(sub, pkg);
  }
  res.json(out);
});

router.post(
  '/voucher',
  codeLimiter,
  body(
    z.object({
      code: z.string().trim().min(4).max(32),
      site: z.string().max(64).optional().nullable(),
      mac: macField,
      phone: z.string().optional().nullable(),
    }),
  ),
  async (req, res) => {
    const site = await findSite(req.body.site);
    const phone = req.body.phone ? normalizePhone(req.body.phone) : null;
    const access = await billing.redeemVoucher({ code: req.body.code, site, mac: req.body.mac, phone });
    res.json({ access });
  },
);

/** Customer checks how much time is left on an access code. */
router.post('/check', codeLimiter, body(z.object({ code: z.string().trim().min(4).max(32) })), async (req, res) => {
  const code = req.body.code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const sub = await db.one(
    `SELECT s.*, p.name AS package_name FROM subscriptions s JOIN packages p ON p.id = s.package_id
      WHERE s.username = $1`,
    [code],
  );
  if (!sub) {
    const voucher = await db.one(`SELECT status FROM vouchers WHERE code = $1`, [code]);
    if (voucher && voucher.status === 'unused') {
      return res.json({ code, status: 'unused', message: 'This voucher has not been used yet. Use it to connect.' });
    }
    throw new HttpError(404, 'Access code not found');
  }
  const remaining = Math.max(0, Math.floor((new Date(sub.expires_at) - Date.now()) / 1000));
  const status = sub.status === 'active' && remaining === 0 ? 'expired' : sub.status;
  res.json({
    code,
    status,
    package: sub.package_name,
    expires_at: sub.expires_at,
    remaining_seconds: status === 'active' ? remaining : 0,
  });
});

module.exports = router;
