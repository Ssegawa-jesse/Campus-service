const jwt = require('jsonwebtoken');
const config = require('../config');
const db = require('../db');
const { HttpError } = require('../utils');

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, vendorId: user.vendor_id || null }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

/** Require a valid dashboard login. Re-reads the user so disabled accounts are locked out at once. */
async function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Please log in');
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please log in again.');
  }
  const user = await db.one(
    `SELECT u.id, u.name, u.email, u.phone, u.role, u.vendor_id, u.active, v.status AS vendor_status
       FROM staff_users u LEFT JOIN vendors v ON v.id = u.vendor_id WHERE u.id = $1`,
    [payload.sub],
  );
  if (!user || !user.active) throw new HttpError(401, 'This account is disabled');
  if (user.role === 'vendor' && user.vendor_status !== 'active') {
    throw new HttpError(403, 'This vendor account is suspended. Contact Jessix WiFi.');
  }
  req.user = user;
  next();
}

function requireRole(role) {
  return (req, _res, next) => {
    if (!req.user || req.user.role !== role) throw new HttpError(403, 'You do not have access to this page');
    next();
  };
}

module.exports = { signToken, authenticate, requireRole };
