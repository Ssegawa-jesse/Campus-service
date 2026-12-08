'use strict';
const config = require('../config');
const { queueMail, sendMail } = require('./mailer');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const c = config.company;

// Branded email design. {{LOGO}} and {{FOOTER_NOTE}} are filled in by the mailer: the logo is attached
// to the email itself, so the Freeport Safaris badge shows even before the website is online.
const GREEN = '#1B4332';
const TERRA = '#BC6C25';
const GOLD = '#E9A321';
const btn = (href, label, bg) => `<a href="${href}" style="display:inline-block;background:${bg};color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;padding:11px 20px;border-radius:999px;margin:4px 3px">${label}</a>`;

function layout(title, bodyHtml, { preheader = '' } = {}) {
  const site = config.siteUrl;
  const online = /^https:\/\//.test(site);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#efe9df;font-family:Arial,Helvetica,sans-serif;color:#1f2a24">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader || title)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#efe9df;padding:24px 10px"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 6px 24px rgba(27,67,50,.12)">
  <tr><td style="height:6px;background:${GOLD};font-size:0;line-height:0">&nbsp;</td></tr>
  <tr><td align="center" style="padding:26px 24px 14px;background:#fffdf8">
    <img src="{{LOGO}}" alt="Freeport Safaris East African Ltd" width="120" style="display:block;width:120px;max-width:120px;height:auto;border:0;margin:0 auto">
    <div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:bold;color:${GREEN};margin-top:10px">${esc(c.name)}</div>
    <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${TERRA};margin-top:4px">Gorilla trekking &middot; Wildlife safaris &middot; Tailor-made tours</div>
  </td></tr>
  <tr><td style="background:${GREEN};padding:18px 28px"><h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.3;color:#ffffff">${esc(title)}</h1></td></tr>
  <tr><td style="padding:26px 28px 10px">${bodyHtml}</td></tr>
  {{FOOTER_NOTE}}
  <tr><td align="center" style="padding:6px 20px 22px">
    ${btn(`https://wa.me/${c.whatsapp[0]}`, 'WhatsApp us', '#25D366')}
    ${btn(`tel:${c.phones[0].replace(/\s/g, '')}`, 'Call us', GREEN)}
    ${online ? btn(`${site}/tours.html`, 'View our safaris', TERRA) : btn(`mailto:${c.emails[0]}`, 'Email us', TERRA)}
  </td></tr>
  <tr><td style="padding:0 28px 24px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f8f5;border-radius:12px"><tr>
      <td style="padding:16px 18px;font-size:13px;line-height:1.7;color:#33413a;vertical-align:top" width="50%">
        <strong style="color:${GREEN}">${esc(c.ceo)}</strong><br>Chief Executive Officer<br>
        <a href="tel:${c.phones[0].replace(/\s/g, '')}" style="color:${TERRA};text-decoration:none">${esc(c.phones[0])}</a><br>
        <a href="mailto:${c.emails[0]}" style="color:${TERRA};text-decoration:none">${esc(c.emails[0])}</a>
      </td>
      <td style="padding:16px 18px;font-size:13px;line-height:1.7;color:#33413a;vertical-align:top" width="50%">
        <strong style="color:${GREEN}">${esc(c.manager)}</strong><br>Manager<br>
        <a href="tel:${c.phones[1].replace(/\s/g, '')}" style="color:${TERRA};text-decoration:none">${esc(c.phones[1])}</a><br>
        <a href="mailto:${c.emails[1]}" style="color:${TERRA};text-decoration:none">${esc(c.emails[1])}</a>
      </td>
    </tr></table>
  </td></tr>
  <tr><td align="center" style="background:${GREEN};padding:18px 24px;font-size:12px;line-height:1.7;color:#cfe0d6">
    <strong style="color:#ffffff">${esc(c.name)}</strong> &middot; ${esc(c.location)}<br>
    Safaris in Uganda, Rwanda, Kenya, Tanzania &amp; Zanzibar<br>
    ${online ? `<a href="${site}" style="color:${GOLD};text-decoration:none">${site.replace(/^https:\/\//, '')}</a><br>` : ''}
    <span style="color:#9fb8aa">You received this email because you contacted us or booked through our website.</span>
  </td></tr>
</table>
</td></tr></table></body></html>`;
}

// A sample of every email, used by "Preview email design" in the dashboard.
function samples() {
  const b = { reference: 'FS-261208-AB12', tour_title: '3-Day Bwindi Gorilla Trekking Safari', travel_date: '2027-03-14', adults: 2, children: 0, full_name: 'Jane Traveller', email: 'jane@example.com', phone: '+44 7700 900123', special_requests: 'Vegetarian meals, please.', status: 'Pending' };
  return {
    booking: { subject: `We received your booking request - ${b.reference}`, html: layout('Thank you for booking with us!', `${p(`Dear ${esc(b.full_name)},`)}${p('We have received your booking request. Our team will confirm availability and send your official trip confirmation shortly, usually within 24 hours.')}${rows(bookingPairs(b))}${p('<br>Questions? Simply reply to this email or WhatsApp us any time.')}`, { preheader: 'Your booking request has been received' }) },
    confirmed: { subject: `Your safari is confirmed - ${b.reference}`, html: layout('Your trip is officially confirmed', `${p(`Dear ${esc(b.full_name)},`)}${p(`Great news! Your <strong>${esc(b.tour_title)}</strong> is confirmed. Our team will contact you with payment details, pick-up information and a packing list.`)}${rows(bookingPairs({ ...b, status: 'Confirmed' }))}${p('<br>We look forward to hosting you in East Africa!')}`) },
    thanks: { subject: 'Thank you, we received your message', html: layout('Thank you, Jane!', `${p('We have received your message and our team will read it shortly. We usually reply within 24 hours.')}<blockquote style="border-left:4px solid ${TERRA};margin:0 0 14px;padding:8px 14px;background:#faf7f2;white-space:pre-wrap">Hello, we would like a 5-day safari in March with gorillas and a game drive.</blockquote>${p('Warm regards,<br>Freeport Safaris Team')}`) },
    reply: { subject: 'Re: Website message from Jane', html: layout('Hello Jane,', `<div style="font-size:15px;line-height:1.6;white-space:pre-wrap">Thank you for your message! March is a great time to visit. We suggest our 7-Day Uganda Primates &amp; Wildlife Classic. I have attached a quote and itinerary.</div>${p(`<br>${esc(c.manager)}<br><span style="color:#666">Manager</span>`)}`) },
  };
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

emails.samples = samples;
emails.layout = layout;

module.exports = emails;
