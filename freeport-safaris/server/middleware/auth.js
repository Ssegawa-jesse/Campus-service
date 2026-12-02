'use strict';
const jwt = require('jsonwebtoken');
const config = require('../config');

function signToken(admin) {
  return jwt.sign({ sub: admin.id, email: admin.email, name: admin.name }, config.auth.jwtSecret, { expiresIn: '12h' });
}

function requireAdmin(req, res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Please log in.' });
  try {
    req.admin = jwt.verify(token, config.auth.jwtSecret);
    next();
  } catch {
    res.status(401).json({ error: 'Your session has expired. Please log in again.' });
  }
}

module.exports = { signToken, requireAdmin };
