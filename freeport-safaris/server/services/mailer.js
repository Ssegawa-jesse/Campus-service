'use strict';
// Sends email with the account set in Dashboard > Email settings (Gmail, any SMTP server, or Resend).
// Falls back to .env values. With nothing configured, emails are printed in the terminal instead.
const nodemailer = require('nodemailer');
const settings = require('./settings');

const status = { lastError: null, lastErrorAt: null, lastSentAt: null, sent: 0, failed: 0 };
let transport = null;
let transportKey = '';

function friendly(err) {
  const msg = String(err?.message || err);
  if (/535|Username and Password not accepted|Invalid login|BadCredentials/i.test(msg)) {
    return 'Gmail refused the login. Use a 16-letter Gmail App Password (not your normal Gmail password) and make sure 2-Step Verification is on.';
  }
  if (/ETIMEDOUT|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ESOCKET|ECONNRESET/i.test(msg)) {
    return `Could not reach the mail server (${msg}). Check the internet connection, host and port.`;
  }
  return msg;
}

async function resolve() {
  const s = await settings.getEmail();
  if (s.provider === 'resend' && s.resendKey) return { mode: 'resend', s };
  if ((s.provider === 'gmail' || s.provider === 'smtp') && s.user && s.pass) {
    const k = JSON.stringify([s.host, s.port, s.secure, s.user, s.pass]);
    if (k !== transportKey) {
      transport = nodemailer.createTransport({
        host: s.provider === 'gmail' ? 'smtp.gmail.com' : s.host,
        port: s.provider === 'gmail' ? 465 : s.port,
        secure: s.provider === 'gmail' ? true : s.secure,
        auth: { user: s.user, pass: s.pass },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
      });
      transportKey = k;
    }
    return { mode: 'smtp', s };
  }
  return { mode: 'console', s };
}

function sender(s, mode) {
  // Gmail only delivers mail "from" the signed-in account, so always use it there.
  if (mode === 'smtp' && s.provider === 'gmail') return `"${s.fromName.replace(/"/g, '')}" <${s.user}>`;
  if (s.from) return s.from.includes('<') ? s.from : `"${s.fromName.replace(/"/g, '')}" <${s.from}>`;
  return `"${s.fromName.replace(/"/g, '')}" <${s.user || 'no-reply@freeportsafaris.com'}>`;
}

async function sendMail({ to, subject, html, text, replyTo }) {
  const recipients = (Array.isArray(to) ? to : [to]).filter(Boolean);
  if (!recipients.length) return { mode: 'skipped' };
  const { mode, s } = await resolve();
  try {
    if (mode === 'resend') {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${s.resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: sender(s, mode), to: recipients, subject, html, text, reply_to: replyTo }),
      });
      if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
    } else if (mode === 'smtp') {
      await transport.sendMail({ from: sender(s, mode), to: recipients.join(', '), subject, html, text, replyTo });
    } else {
      console.log(`\n[mail NOT SENT - set up Dashboard > Email settings] To: ${recipients.join(', ')}\nSubject: ${subject}\n${text}\n`);
      return { mode };
    }
    status.lastSentAt = new Date().toISOString();
    status.sent += 1;
    // A successful send clears the old warning in the dashboard.
    status.lastError = null;
    status.lastErrorAt = null;
    return { mode };
  } catch (err) {
    status.lastError = friendly(err);
    status.lastErrorAt = new Date().toISOString();
    status.failed += 1;
    throw new Error(status.lastError);
  }
}

// Fire-and-forget so a slow mail server never delays the visitor's response.
function queueMail(message) {
  sendMail(message).catch((err) => console.error('[mail] failed:', message.subject, '-', err.message));
}

// Called when the email settings are saved: old errors belonged to the old settings.
function resetStatus() {
  status.lastError = null;
  status.lastErrorAt = null;
}

async function mailStatus() {
  const { mode, s } = await resolve();
  return {
    mode,
    provider: s.provider,
    user: s.user || '',
    from: sender(s, mode),
    source: s.source,
    secretLost: s.secretLost,
    ...status,
  };
}

module.exports = { sendMail, queueMail, mailStatus, resetStatus };
