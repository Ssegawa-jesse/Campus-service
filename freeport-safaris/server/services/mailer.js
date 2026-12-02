'use strict';
// Sends email through Resend (RESEND_API_KEY) or any SMTP server such as Gmail (SMTP_*).
// With neither configured, emails are printed to the console so nothing breaks in development.
const nodemailer = require('nodemailer');
const config = require('../config');

let transport = null;
if (!config.mail.resendKey && config.mail.smtp.host && config.mail.smtp.user) {
  transport = nodemailer.createTransport({
    host: config.mail.smtp.host,
    port: config.mail.smtp.port,
    secure: config.mail.smtp.secure,
    auth: { user: config.mail.smtp.user, pass: config.mail.smtp.pass },
  });
}

const mode = config.mail.resendKey ? 'resend' : transport ? 'smtp' : 'console';

async function sendMail({ to, subject, html, text, replyTo }) {
  const recipients = Array.isArray(to) ? to : [to];
  if (mode === 'resend') {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.mail.resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: config.mail.from, to: recipients, subject, html, text, reply_to: replyTo }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
    return;
  }
  if (mode === 'smtp') {
    await transport.sendMail({ from: config.mail.from, to: recipients.join(', '), subject, html, text, replyTo });
    return;
  }
  console.log(`\n[mail:console] To: ${recipients.join(', ')}${replyTo ? ` | Reply-To: ${replyTo}` : ''}\nSubject: ${subject}\n${text}\n`);
}

// Fire-and-forget so a slow mail server never delays the visitor's response.
function queueMail(message) {
  sendMail(message).catch((err) => console.error('[mail] failed:', message.subject, err.message));
}

module.exports = { sendMail, queueMail, mailMode: mode };
