'use strict';
const jwt = require('jsonwebtoken');
const config = require('../config');
const { db } = require('../db');

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, config.auth.jwtSecret, { expiresIn: '12h' });
}

// Any approved staff member or partner operator. The account is re-checked on every request,
// so suspending someone in the dashboard locks them out straight away.
async function requireUser(req, res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Please log in.' });
  let payload;
  try {
    payload = jwt.verify(token, config.auth.jwtSecret);
  } catch {
    return res.status(401).json({ error: 'Your session has expired. Please log in again.' });
  }
  const user = await db.get('admins', payload.sub);
  if (!user || user.status !== 'approved') return res.status(401).json({ error: 'Your account is not active. Please contact the Freeport Safaris team.' });
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Only Freeport Safaris administrators can do this.' });
  next();
}

const publicUser = ({ password_hash, ...u }) => u;

module.exports = { signToken, requireUser, requireAdmin, publicUser };
