const crypto = require('crypto');

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// No 0/O, 1/I/L so codes are easy to read off a printed voucher.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function randomCode(length = 8) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

function reference(prefix = 'JX') {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

/**
 * Normalise a Ugandan phone number to 2567XXXXXXXX.
 * Accepts 07XXXXXXXX, 7XXXXXXXX, +2567XXXXXXXX, 2567XXXXXXXX.
 */
function normalizePhone(input) {
  const digits = String(input || '').replace(/\D/g, '');
  let local;
  if (digits.length === 12 && digits.startsWith('256')) local = digits.slice(3);
  else if (digits.length === 10 && digits.startsWith('0')) local = digits.slice(1);
  else if (digits.length === 9) local = digits;
  else return null;
  if (!/^7\d{8}$/.test(local)) return null;
  return `256${local}`;
}

/** Guess the mobile money network from a 2567XXXXXXXX number. */
function detectNetwork(phone) {
  const prefix = phone.slice(3, 5);
  if (['76', '77', '78', '79'].includes(prefix)) return 'MTN';
  if (['70', '74', '75'].includes(prefix)) return 'AIRTEL';
  return null;
}

/** Format a Date the way FreeRADIUS' Expiration attribute expects: "09 Dec 2026 21:30:00". */
function radiusDate(date, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.day} ${parts.month.slice(0, 3)} ${parts.year} ${parts.hour}:${parts.minute}:${parts.second}`;
}

function formatDuration(minutes) {
  if (minutes % 10080 === 0) return `${minutes / 10080} week${minutes === 10080 ? '' : 's'}`;
  if (minutes % 1440 === 0) return `${minutes / 1440} day${minutes === 1440 ? '' : 's'}`;
  if (minutes % 60 === 0) return `${minutes / 60} hour${minutes === 60 ? '' : 's'}`;
  return `${minutes} minutes`;
}

/** Parse ?page=&pageSize= safely. */
function paging(q, defaultSize = 50) {
  const page = Math.max(1, parseInt(q.page, 10) || 1);
  const pageSize = Math.min(500, Math.max(1, parseInt(q.pageSize, 10) || defaultSize));
  return { limit: pageSize, offset: (page - 1) * pageSize, page, pageSize };
}

module.exports = {
  HttpError,
  randomCode,
  reference,
  normalizePhone,
  detectNetwork,
  radiusDate,
  formatDuration,
  paging,
};
