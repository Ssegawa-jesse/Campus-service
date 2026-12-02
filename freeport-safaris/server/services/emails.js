'use strict';
const config = require('../config');
const { queueMail } = require('./mailer');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const c = config.company;

function layout(title, bodyHtml) {
  return `<!doctype html><html><body style="margin:0;background:#f6f3ee;font-family:Arial,Helvetica,sans-serif;color:#1f2a24">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:10px;overflow:hidden">
<tr><td style="background:#1B4332;padding:20px 28px;color:#fff">
<img src="${config.siteUrl}/img/logo.webp" alt="" width="56" height="56" style="vertical-align:middle;border-radius:8px;background:#fff">
<span style="font-size:20px;font-weight:bold;margin-left:12px;vertical-align:middle">${esc(c.name)}</span></td></tr>
<tr><td style="padding:28px"><h2 style="margin:0 0 16px;color:#1B4332;font-family:Georgia,serif">${esc(title)}</h2>${bodyHtml}</td></tr>
<tr><td style="background:#faf7f2;padding:18px 28px;font-size:13px;color:#555;line-height:1.6">
${esc(c.name)} &middot; ${esc(c.location)}<br>
Call or WhatsApp: ${c.phones.map(esc).join(' / ')}<br>
Email: ${c.emails.map((e) => `<a href="mailto:${e}" style="color:#BC6C25">${e}</a>`).join(' / ')}</td></tr>
</table></td></tr></table></body></html>`;
}

const rows = (pairs) => `<table cellpadding="6" cellspacing="0" style="width:100%;border-collapse:collapse;font-size:14px">${pairs
  .filter(([, v]) => v !== undefined && v !== null && v !== '')
  .map(([k, v]) => `<tr><td style="border-bottom:1px solid #eee;color:#666;width:38%">${esc(k)}</td><td style="border-bottom:1px solid #eee"><strong>${esc(v)}</strong></td></tr>`)
  .join('')}</table>`;
const toText = (pairs) => pairs.filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${k}: ${v}`).join('\n');
const p = (t) => `<p style="font-size:15px;line-height:1.6;margin:0 0 14px">${t}</p>`;

function bookingPairs(b) {
  return [
    ['Booking reference', b.reference], ['Tour', b.tour_title], ['Travel date', b.travel_date],
    ['Adults', b.adults], ['Children', b.children], ['Name', b.full_name], ['Email', b.email],
    ['Phone / WhatsApp', b.phone], ['Special requests', b.special_requests], ['Status', b.status],
  ];
}

const emails = {
  bookingReceived(b) {
    const pairs = bookingPairs(b);
    queueMail({
      to: b.email,
      replyTo: config.adminEmails[0],
      subject: `We received your booking request - ${b.reference}`,
      html: layout('Thank you for booking with us!', `${p(`Dear ${esc(b.full_name)},`)}${p('We have received your booking request. Our team will confirm availability and send your official trip confirmation shortly, usually within 24 hours.')}${rows(pairs)}${p('<br>Questions? Simply reply to this email or WhatsApp us any time.')}`),
      text: `Dear ${b.full_name},\n\nWe have received your booking request. Our team will confirm availability shortly.\n\n${toText(pairs)}\n\n${c.name}`,
    });
    queueMail({
      to: config.adminEmails,
      replyTo: b.email,
      subject: `New booking: ${b.tour_title} - ${b.full_name} (${b.reference})`,
      html: layout('New booking request', `${rows(pairs)}${p(`<br><a href="${config.siteUrl}/admin/#bookings" style="color:#BC6C25">Open the bookings manager</a>`)}`),
      text: `New booking request\n\n${toText(pairs)}`,
    });
  },

  bookingStatusChanged(b) {
    const pairs = bookingPairs(b);
    if (b.status === 'Confirmed') {
      queueMail({
        to: b.email,
        replyTo: config.adminEmails[0],
        subject: `Your safari is confirmed - ${b.reference}`,
        html: layout('Your trip is officially confirmed', `${p(`Dear ${esc(b.full_name)},`)}${p(`Great news! Your <strong>${esc(b.tour_title)}</strong> is confirmed. Our team will contact you with payment details, pick-up information and a packing list.`)}${rows(pairs)}${p('<br>We look forward to hosting you in East Africa!')}`),
        text: `Dear ${b.full_name},\n\nYour ${b.tour_title} is confirmed.\n\n${toText(pairs)}\n\n${c.name}`,
      });
    } else if (b.status === 'Cancelled') {
      queueMail({
        to: b.email,
        replyTo: config.adminEmails[0],
        subject: `Booking update - ${b.reference}`,
        html: layout('Booking update', `${p(`Dear ${esc(b.full_name)},`)}${p('Your booking has been marked as cancelled. If this is unexpected or you would like to choose another date, please reply to this email or WhatsApp us.')}${rows(pairs)}`),
        text: `Dear ${b.full_name},\n\nYour booking ${b.reference} has been cancelled. Reply to this email to rebook.\n\n${c.name}`,
      });
    }
  },

  // kind: 'comment' | 'review' | 'message'
  feedbackReceived(kind, { name, email, details, body }) {
    const label = { comment: 'comment', review: 'review', message: 'message' }[kind] || 'message';
    queueMail({
      to: email,
      replyTo: config.adminEmails[0],
      subject: `Thank you, we received your ${label}`,
      html: layout(`Thank you, ${name}!`, `${p(`We have received your ${label} and our team will read it shortly.${kind === 'message' ? ' We usually reply within 24 hours.' : ' It will appear on our website once approved.'}`)}<blockquote style="border-left:4px solid #BC6C25;margin:0 0 14px;padding:8px 14px;background:#faf7f2;white-space:pre-wrap">${esc(body)}</blockquote>${p('Warm regards,<br>Freeport Safaris Team')}`),
      text: `Thank you, ${name}! We have received your ${label}.\n\n"${body}"\n\n${c.name}`,
    });
    queueMail({
      to: config.adminEmails,
      replyTo: email,
      subject: `New ${label} from ${name}`,
      html: layout(`New ${label} received`, `${rows([['Name', name], ['Email', email], ...details])}<blockquote style="border-left:4px solid #1B4332;margin:14px 0;padding:8px 14px;background:#f3f7f4;white-space:pre-wrap">${esc(body)}</blockquote>${p(`Reply to this email to answer ${esc(name)} directly.${kind !== 'message' ? ` <a href="${config.siteUrl}/admin/#moderation" style="color:#BC6C25">Moderate in the dashboard</a>.` : ''}`)}`),
      text: `New ${label}\n\n${toText([['Name', name], ['Email', email], ...details])}\n\n${body}`,
    });
  },
};

module.exports = emails;
