const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const db = require('../db');
const { signToken, authenticate } = require('../middleware/auth');
const { body } = require('../middleware/validate');
const { HttpError } = require('../utils');

const router = express.Router();

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });

router.post(
  '/login',
  loginLimiter,
  body(z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) })),
  async (req, res) => {
    const user = await db.one(
      `SELECT u.*, v.status AS vendor_status, v.name AS vendor_name
         FROM staff_users u LEFT JOIN vendors v ON v.id = u.vendor_id WHERE lower(u.email) = $1`,
      [req.body.email],
    );
    if (!user || !(await bcrypt.compare(req.body.password, user.password_hash))) {
      throw new HttpError(401, 'Wrong email or password');
    }
    if (!user.active) throw new HttpError(403, 'This account is disabled');
    if (user.role === 'vendor' && user.vendor_status !== 'active') {
      throw new HttpError(403, 'This vendor account is suspended. Contact Jessix WiFi.');
    }
    await db.query('UPDATE staff_users SET last_login_at = now() WHERE id = $1', [user.id]);
    res.json({
      token: signToken(user),
      user: { id: user.id, name: user.name, email: user.email, role: user.role, vendor_id: user.vendor_id, vendor_name: user.vendor_name },
    });
  },
);

router.get('/me', authenticate, async (req, res) => {
  const vendor = req.user.vendor_id
    ? await db.one('SELECT id, name, business_name, commission_rate FROM vendors WHERE id = $1', [req.user.vendor_id])
    : null;
  res.json({ user: { ...req.user, vendor_name: vendor ? vendor.name : null }, vendor });
});

router.post(
  '/change-password',
  authenticate,
  body(z.object({ current_password: z.string().min(1), new_password: z.string().min(8, 'must be at least 8 characters') })),
  async (req, res) => {
    const user = await db.one('SELECT password_hash FROM staff_users WHERE id = $1', [req.user.id]);
    if (!(await bcrypt.compare(req.body.current_password, user.password_hash))) {
      throw new HttpError(400, 'Your current password is wrong');
    }
    await db.query('UPDATE staff_users SET password_hash = $2 WHERE id = $1', [
      req.user.id,
      await bcrypt.hash(req.body.new_password, 10),
    ]);
    res.json({ ok: true });
  },
);

module.exports = router;
