'use strict';
// Sends email with the account set in Dashboard > Email settings (Gmail, any SMTP server, or Resend).
// Falls back to .env values. With nothing configured, emails are printed in the terminal instead.
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const config = require('../config');
const settings = require('./settings');

const LOGO_FILE = path.join(__dirname, '..', '..', 'public', 'img', 'email-logo.png');
const escHtml = (t) => String(t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// Fills in the logo and the footer message of the branded email design.
function finishHtml(html, s, logoSrc) {
  if (!html) return html;
  const note = s.footerNote ? `<tr><td style="padding:0 28px 18px"><div style="border-left:4px solid #E9A321;background:#fffaf0;padding:12px 16px;border-radius:0 10px 10px 0;font-size:14px;line-height:1.6;color:#4a3b1c;white-space:pre-wrap">${escHtml(s.footerNote)}</div></td></tr>` : '';
  return html.replace(/\{\{LOGO\}\}/g, logoSrc).replace('{{FOOTER_NOTE}}', note);
}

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
  const usesLogo = Boolean(html && html.includes('{{LOGO}}'));
  const hasLogoFile = usesLogo && fs.existsSync(LOGO_FILE);
  try {
    if (mode === 'resend') {
      // Resend: use the online logo once the site is live; otherwise attach it inline.
      const online = /^https:\/\//.test(config.siteUrl);
      const body = { from: sender(s, mode), to: recipients, subject, html: finishHtml(html, s, online ? `${config.siteUrl}/img/email-logo.png` : 'cid:fs-logo'), text, reply_to: replyTo };
      if (hasLogoFile && !online) body.attachments = [{ filename: 'freeport-safaris.png', content: fs.readFileSync(LOGO_FILE).toString('base64'), content_id: 'fs-logo' }];
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${s.resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
    } else if (mode === 'smtp') {
      // The logo travels inside the email (inline attachment), so it shows in Gmail, Outlook and phones.
      await transport.sendMail({
        from: sender(s, mode), to: recipients.join(', '), subject, text, replyTo,
        html: finishHtml(html, s, 'cid:fs-logo'),
        attachments: hasLogoFile ? [{ filename: 'freeport-safaris.png', path: LOGO_FILE, cid: 'fs-logo' }] : [],
      });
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
  const job = sendMail(message).catch((err) => console.error('[mail] failed:', message.subject, '-', err.message));
  // On Vercel the function would be frozen right after replying; waitUntil lets the email finish first.
  if (config.onVercel) {
    try { require('@vercel/functions').waitUntil(job); } catch { /* not available locally */ }
  }
  return job;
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

// For the dashboard preview: the logo is loaded from the website instead of an attachment.
async function previewHtml(html) {
  const s = await settings.getEmail();
  return finishHtml(html, s, '/img/email-logo.png');
}

module.exports = { sendMail, queueMail, mailStatus, resetStatus, previewHtml };
