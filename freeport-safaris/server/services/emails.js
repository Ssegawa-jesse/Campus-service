'use strict';
const config = require('../config');
const { queueMail, sendMail } = require('./mailer');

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
  // operatorEmail: the partner operator who owns the tour, if any, also gets the alert.
  bookingReceived(b, operatorEmail) {
    const pairs = bookingPairs(b);
    queueMail({
      to: b.email,
      replyTo: config.adminEmails[0],
      subject: `We received your booking request - ${b.reference}`,
      html: layout('Thank you for booking with us!', `${p(`Dear ${esc(b.full_name)},`)}${p('We have received your booking request. Our team will confirm availability and send your official trip confirmation shortly, usually within 24 hours.')}${rows(pairs)}${p('<br>Questions? Simply reply to this email or WhatsApp us any time.')}`),
      text: `Dear ${b.full_name},\n\nWe have received your booking request. Our team will confirm availability shortly.\n\n${toText(pairs)}\n\n${c.name}`,
    });
    queueMail({
      to: [...new Set([...config.adminEmails, operatorEmail].filter(Boolean))],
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

  operatorApplied(op) {
    const pairs = [['Company', op.company], ['Contact person', op.name], ['Email', op.email], ['Phone', op.phone], ['Website', op.website]];
    queueMail({
      to: op.email,
      replyTo: config.adminEmails[0],
      subject: 'We received your operator application',
      html: layout(`Thank you, ${op.name}!`, `${p(`We have received the application for <strong>${esc(op.company)}</strong> to join Freeport Safaris as a partner operator.`)}${p('Our team will review it and email you once your account is approved. You can then log in to add your tours.')}${rows(pairs)}`),
      text: `Thank you, ${op.name}! We received the operator application for ${op.company}. We will email you once it is approved.\n\n${c.name}`,
    });
    queueMail({
      to: config.adminEmails,
      replyTo: op.email,
      subject: `New operator application: ${op.company}`,
      html: layout('New partner operator application', `${rows(pairs)}${op.bio ? `<blockquote style="border-left:4px solid #1B4332;margin:14px 0;padding:8px 14px;background:#f3f7f4;white-space:pre-wrap">${esc(op.bio)}</blockquote>` : ''}${p(`<a href="${config.siteUrl}/admin/#people" style="color:#BC6C25">Approve or reject in the dashboard</a>`)}`),
      text: `New operator application\n\n${toText(pairs)}\n\n${op.bio || ''}\n\nApprove it at ${config.siteUrl}/admin/#people`,
    });
  },

  operatorStatusChanged(op) {
    if (op.status === 'approved') {
      queueMail({
        to: op.email,
        replyTo: config.adminEmails[0],
        subject: 'Your Freeport Safaris operator account is approved',
        html: layout('Welcome aboard!', `${p(`Dear ${esc(op.name)},`)}${p(`Your partner operator account for <strong>${esc(op.company || op.name)}</strong> has been approved.`)}${p(`Log in at <a href="${config.siteUrl}/admin/login" style="color:#BC6C25">${config.siteUrl}/admin/login</a> with your email and the password you chose to add your photo and tours. New tours appear on the website after our team reviews them.`)}`),
        text: `Dear ${op.name},\n\nYour operator account is approved. Log in at ${config.siteUrl}/admin/login\n\n${c.name}`,
      });
    } else if (op.status === 'rejected' || op.status === 'suspended') {
      queueMail({
        to: op.email,
        replyTo: config.adminEmails[0],
        subject: 'Update on your Freeport Safaris operator account',
        html: layout('Account update', `${p(`Dear ${esc(op.name)},`)}${p(op.status === 'rejected' ? 'Thank you for your interest. We are unable to approve your operator application at this time.' : 'Your operator account has been paused.')}${p('If you have questions, simply reply to this email.')}`),
        text: `Dear ${op.name},\n\nYour operator account status is now: ${op.status}. Reply to this email with any questions.\n\n${c.name}`,
      });
    }
  },

  tourNeedsReview(tour, op) {
    queueMail({
      to: config.adminEmails,
      replyTo: op.email,
      subject: `Tour waiting for approval: ${tour.title}`,
      html: layout('A partner tour needs review', `${rows([['Tour', tour.title], ['Operator', op.company || op.name], ['Price', `USD ${tour.price_usd}`], ['Days', tour.duration_days]])}${p(`<br><a href="${config.siteUrl}/admin/#tours" style="color:#BC6C25">Review and publish it in the dashboard</a>`)}`),
      text: `${op.company || op.name} submitted "${tour.title}" for review: ${config.siteUrl}/admin/#tours`,
    });
  },

  questionReceived(q, tour) {
    queueMail({
      to: q.email,
      replyTo: config.adminEmails[0],
      subject: `We received your question about ${tour.title}`,
      html: layout(`Thank you, ${q.name}!`, `${p(`We have received your question about <strong>${esc(tour.title)}</strong>. Our team will answer by email shortly, and the answer may also be shown on the tour page to help other travellers.`)}<blockquote style="border-left:4px solid #BC6C25;margin:0 0 14px;padding:8px 14px;background:#faf7f2;white-space:pre-wrap">${esc(q.question)}</blockquote>`),
      text: `Thank you, ${q.name}! We received your question about ${tour.title}:\n\n${q.question}\n\n${c.name}`,
    });
    queueMail({
      to: config.adminEmails,
      replyTo: q.email,
      subject: `Tour question: ${tour.title}`,
      html: layout('New question about a tour', `${rows([['Tour', tour.title], ['Name', q.name], ['Email', q.email]])}<blockquote style="border-left:4px solid #1B4332;margin:14px 0;padding:8px 14px;background:#f3f7f4;white-space:pre-wrap">${esc(q.question)}</blockquote>${p(`<a href="${config.siteUrl}/admin/#moderation" style="color:#BC6C25">Answer it in the dashboard</a> so the answer is emailed and shown on the tour page.`)}`),
      text: `New question about ${tour.title} from ${q.name} (${q.email}):\n\n${q.question}\n\nAnswer it at ${config.siteUrl}/admin/#moderation`,
    });
  },

  questionAnswered(q, tour, staff) {
    queueMail({
      to: q.email,
      replyTo: staff.email,
      subject: `Answer to your question about ${tour.title}`,
      html: layout(`Hello ${q.name},`, `${p(`Here is our answer to your question about <strong>${esc(tour.title)}</strong>:`)}<blockquote style="border-left:4px solid #ddd;margin:0 0 14px;padding:8px 14px;color:#666;white-space:pre-wrap">${esc(q.question)}</blockquote><div style="font-size:15px;line-height:1.6;white-space:pre-wrap">${esc(q.answer)}</div>${p(`<br><a href="${config.siteUrl}/tours.html?tour=${encodeURIComponent(tour.slug)}" style="color:#BC6C25">View the tour</a> · ${esc(staff.name)}`)}`),
      text: `Hello ${q.name},\n\nYour question: ${q.question}\n\nOur answer: ${q.answer}\n\n${staff.name}, ${c.name}`,
    });
  },

  // Awaited so the dashboard can tell the admin whether the reply was really sent.
  async messageReply(msg, replyBody, staff) {
    const quoted = String(msg.body).split('\n').map((l) => `> ${l}`).join('\n');
    await sendMail({
      to: msg.email,
      replyTo: staff.email,
      subject: `Re: ${msg.subject}`,
      html: layout(`Hello ${msg.name},`, `<div style="font-size:15px;line-height:1.6;white-space:pre-wrap">${esc(replyBody)}</div>${p(`<br>${esc(staff.name)}${staff.title ? `<br><span style="color:#666">${esc(staff.title)}</span>` : ''}`)}<blockquote style="border-left:4px solid #ddd;margin:18px 0 0;padding:8px 14px;color:#666;white-space:pre-wrap;font-size:13px">${esc(msg.body)}</blockquote>`),
      text: `Hello ${msg.name},\n\n${replyBody}\n\n${staff.name}\n${c.name}\n\n${quoted}`,
    });
  },
};

module.exports = emails;
