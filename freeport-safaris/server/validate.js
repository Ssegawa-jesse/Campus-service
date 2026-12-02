'use strict';
// Small input helpers shared by the routes.
class ValidationError extends Error {}

const str = (v, { max = 500, required = false, name = 'field' } = {}) => {
  const s = typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim();
  if (required && !s) throw new ValidationError(`${name} is required.`);
  if (s.length > max) throw new ValidationError(`${name} is too long (max ${max} characters).`);
  return s;
};
const email = (v) => {
  const s = str(v, { max: 200, required: true, name: 'Email' }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) throw new ValidationError('Please enter a valid email address.');
  return s;
};
const int = (v, { min = 0, max = 1000, name = 'number', fallback } = {}) => {
  if ((v === '' || v == null) && fallback !== undefined) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new ValidationError(`${name} must be a whole number between ${min} and ${max}.`);
  return n;
};
const date = (v, { name = 'Date', future = false } = {}) => {
  const s = str(v, { max: 10, required: true, name });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) throw new ValidationError(`${name} is not a valid date.`);
  if (future && s < new Date().toISOString().slice(0, 10)) throw new ValidationError(`${name} must be today or later.`);
  return s;
};
const lines = (v, max = 40) => (Array.isArray(v) ? v : String(v || '').split('\n'))
  .map((x) => String(x).trim()).filter(Boolean).slice(0, max).map((x) => x.slice(0, 300));
const urls = (v, max = 30) => (Array.isArray(v) ? v : []).map(String)
  .filter((u) => /^(https?:\/\/|\/)/.test(u) && u.length < 1000).slice(0, max);
const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').slice(0, 80);

module.exports = { ValidationError, str, email, int, date, lines, urls, slugify };
