'use strict';
// Website settings (images and text) and the email account, editable from the admin dashboard.
const crypto = require('crypto');
const config = require('../config');
const { db } = require('../db');

const DEFAULT_SITE = {
  logo: '/img/logo.webp',
  hero_eyebrow: 'Freeport Safaris East African Ltd',
  hero_title: 'Discover the wild heart of East Africa',
  hero_subtitle: 'Gorilla treks in misty forests, the thunder of Murchison Falls and endless savanna sunsets. Tailor-made safaris planned by a local team in Kampala.',
  // Background video at the top of the home page. The photos below are used when it is off.
  hero_video: '/video/uganda-pearl-of-africa.mp4',
  hero_video_poster: '/video/hero-poster.jpg',
  hero_video_on: true,
  hero_images: ['/img/photos/murchison-falls-boat-cruise.jpg', '/img/photos/kazinga-channel-elephants.jpg', '/img/photos/game-drive-lions.jpg', '/img/photos/top-of-murchison-falls-flag.jpg'],
  banner_tours: '/img/photos/open-vehicle-savanna.jpg',
  banner_blog: '/img/photos/sipi-falls-view.jpg',
  banner_contact: '/img/photos/equator-uganda.jpg',
  banner_operators: '/img/photos/safari-van-park-gate.jpg',
  cta_title: 'Not sure where to start?',
  cta_text: 'Ask Freeport AI, chat with us on WhatsApp, or send a custom trip request. We reply fast.',
  banner_about: '/img/photos/safari-vans-road.jpg',
  banner_travel: '/img/photos/wagagai-peak.jpg',
  about_image: '/img/photos/safari-van-group.jpg',
  vehicle_image: '/img/photos/game-drive-lions.jpg',
  dest_uganda: '/img/photos/murchison-falls-boat-cruise.jpg',
  dest_rwanda: '/img/photos/mountain-gorilla.jpg',
  dest_kenya: '/img/photos/giraffe-centre-nairobi.jpg',
  dest_tanzania: '/img/scenes/crater.svg',
  dest_zanzibar: '/img/scenes/lake.svg',
  dest_burundi: '/img/scenes/nile.svg',
  deal_note: 'Price per person. Groups of 4 or more get special rates - ask us for a quote.',
  // Payment details are left empty until the company fills them in (never guessed).
  deposit_percent: '',
  bank_name: '',
  bank_branch: '',
  bank_account_name: '',
  bank_account_number: '',
  bank_swift: '',
  mobile_money: '',
  card_payment_url: '',
  payment_notes: '',
  // Booking conditions shown on /terms.html. Lines starting with "## " become headings.
  terms_text: "## 1. Making a booking\nA booking is confirmed when we have received your deposit and sent you a written confirmation. Please check that all names, dates and passport details are correct when you receive it.\n\n## 2. Deposit and balance\nA deposit is due to confirm your safari (see our Payment Methods page for the current amount). The balance is due before you travel, on the date shown on your invoice. If the balance is not paid on time we may treat the booking as cancelled.\n\n## 3. Permits\nGorilla and chimpanzee permits are bought from the park authorities as soon as you book, so their cost is usually paid in full at the time of booking. Permits are issued by the Uganda Wildlife Authority (or the relevant authority in other countries) and their rules on refunds and date changes apply.\n\n## 4. Prices\nPrices are per person in US dollars unless stated otherwise. They are based on the number of travellers, dates and accommodation in your quote. Changes in park fees, permit prices or taxes set by governments may affect the final price; we will always tell you before you pay.\n\n## 5. Changes by you\nWe will always try to help if you need to change your dates or itinerary. Changes depend on availability and any extra costs charged by lodges, airlines or parks.\n\n## 6. Cancellations by you\nPlease tell us in writing as soon as possible if you need to cancel. Cancellation charges depend on how close to your travel date you cancel and on the amounts already paid to lodges, airlines and park authorities. The charges that apply to your trip are shown on your confirmation.\n\n## 7. Changes or cancellations by us\nVery rarely we may need to change your itinerary because of weather, road conditions, safety or events outside our control. We will offer a similar alternative of equal value, or a refund of the affected services.\n\n## 8. Travel documents, health and insurance\nYou are responsible for having a valid passport, visas and the vaccinations required to enter each country. Comprehensive travel insurance that covers medical treatment, evacuation and cancellation is strongly recommended.\n\n## 9. Your safety\nPlease follow your guide's instructions and park rules at all times, especially near wild animals. Activities such as trekking and rafting carry natural risks and are undertaken at your own choice.\n\n## 10. Questions\nIf you have any questions about these conditions, please contact us before you book.",
  // Extra team members shown on the About page (guides, drivers, planners) who do not need a login.
  team_members: [],
  faqs: [
    { q: 'When is the best time to visit Uganda?', a: 'Uganda can be visited all year. The drier months, June to September and December to February, are the most popular for gorilla trekking and game drives. The green seasons (March to May and October to November) are quieter, lush and often cheaper.' },
    { q: 'How fit do I need to be for gorilla trekking?', a: 'A reasonable level of fitness is enough. Treks can take 1 to 6 hours over steep, muddy ground. Porters can carry your bag and help you on difficult sections, and walking sticks are provided.' },
    { q: 'How much is a gorilla permit?', a: 'Uganda Wildlife Authority sets the price; for foreign non-residents it is currently USD 800 per person. Permits are limited, so we book yours as soon as you confirm your safari.' },
    { q: 'Do I need a visa?', a: 'Most visitors need a visa for Uganda, applied for online through the official e-visa portal before travel. The East Africa Tourist Visa covers Uganda, Rwanda and Kenya in one visa. We are happy to guide you through the application.' },
    { q: 'Which vaccinations are required?', a: 'A yellow fever vaccination certificate is required to enter Uganda. Malaria prevention is strongly recommended. Please speak to a travel health clinic about other vaccinations before you travel.' },
    { q: 'Is Uganda safe for tourists?', a: 'Uganda is a welcoming country and millions of visitors travel safely every year. Our driver-guides know every route, and we follow official travel advice and park rules at all times.' },
    { q: 'Can I customise a tour?', a: 'Yes. Every safari is private and can be changed to suit your dates, budget, interests and choice of accommodation. Send us a quote request and we will plan it with you.' },
    { q: 'What vehicle will we travel in?', a: 'You travel in a private 4x4 safari vehicle with a pop-up roof for game viewing, window seats for everyone, and an experienced English-speaking driver-guide.' },
    { q: 'How do I pay for my safari?', a: 'Once your trip is confirmed we send an invoice. You can pay by bank transfer, mobile money or card. See our Payment Methods page for details.' },
    { q: 'Can children go on safari?', a: 'Yes, families are very welcome. The minimum age for gorilla trekking is 15 years and for chimpanzee tracking 12 years, but children can enjoy game drives, boat cruises and cultural visits.' },
  ],
};
const TEXT_LIMITS = {
  hero_eyebrow: 160, hero_title: 160, hero_subtitle: 400, cta_title: 160, cta_text: 400, deal_note: 300,
  deposit_percent: 3, bank_name: 120, bank_branch: 120, bank_account_name: 160, bank_account_number: 60, bank_swift: 20,
  mobile_money: 300, payment_notes: 1500, terms_text: 30000,
};
const TEXT_KEYS = Object.keys(TEXT_LIMITS);
// Values that may be cleared (payment details start empty).
const CLEARABLE = ['deposit_percent', 'bank_name', 'bank_branch', 'bank_account_name', 'bank_account_number', 'bank_swift', 'mobile_money', 'payment_notes'];
const IMAGE_KEYS = ['hero_video', 'hero_video_poster', 'logo', 'banner_tours', 'banner_blog', 'banner_contact', 'banner_operators', 'banner_about', 'banner_travel',
  'about_image', 'vehicle_image', 'dest_uganda', 'dest_rwanda', 'dest_kenya', 'dest_tanzania', 'dest_zanzibar', 'dest_burundi'];

let siteCache = null;
let emailCache = null;

/* ---------- secret encryption (email passwords / API keys at rest) ---------- */
const key = () => crypto.createHash('sha256').update(`${config.auth.jwtSecret}:email-settings`).digest();
function encrypt(text) {
  if (!text) return '';
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return `v1:${iv.toString('base64')}:${c.getAuthTag().toString('base64')}:${enc.toString('base64')}`;
}
function decrypt(blob) {
  if (!blob) return '';
  try {
    const [, iv, tag, data] = blob.split(':');
    const d = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
    d.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(data, 'base64')), d.final()]).toString('utf8');
  } catch {
    return null; // JWT_SECRET changed: the password must be entered again
  }
}

async function getSite() {
  if (!siteCache) {
    const row = await db.get('settings', 'site');
    siteCache = { ...DEFAULT_SITE, ...(row?.value || {}) };
  }
  return siteCache;
}

async function saveSite(input) {
  const current = await getSite();
  const next = { ...current };
  const okUrl = (u) => typeof u === 'string' && /^(https?:\/\/|\/)/.test(u) && u.length < 1000;
  for (const k of TEXT_KEYS) {
    if (typeof input[k] !== 'string') continue;
    const val = input[k].trim().slice(0, TEXT_LIMITS[k]);
    next[k] = CLEARABLE.includes(k) ? val : val || DEFAULT_SITE[k];
  }
  if (next.deposit_percent && !/^\d{1,3}$/.test(next.deposit_percent)) next.deposit_percent = '';
  if (input.card_payment_url !== undefined) next.card_payment_url = /^https:\/\//.test(input.card_payment_url) && input.card_payment_url.length < 500 ? input.card_payment_url : '';
  if (input.hero_video_on !== undefined) next.hero_video_on = Boolean(input.hero_video_on);
  if (Array.isArray(input.team_members)) {
    next.team_members = input.team_members
      .map((m) => ({ name: String(m?.name || '').trim().slice(0, 100), role: String(m?.role || '').trim().slice(0, 100), photo: okUrl(m?.photo) ? m.photo : '', bio: String(m?.bio || '').trim().slice(0, 400) }))
      .filter((m) => m.name)
      .slice(0, 40);
  }
  if (Array.isArray(input.faqs)) {
    next.faqs = input.faqs
      .map((f) => ({ q: String(f?.q || '').trim().slice(0, 300), a: String(f?.a || '').trim().slice(0, 2000) }))
      .filter((f) => f.q && f.a)
      .slice(0, 40);
  }
  for (const k of IMAGE_KEYS) if (input[k] !== undefined) next[k] = okUrl(input[k]) ? input[k] : DEFAULT_SITE[k];
  if (Array.isArray(input.hero_images)) {
    const list = input.hero_images.filter(okUrl).slice(0, 10);
    next.hero_images = list.length ? list : DEFAULT_SITE.hero_images;
  }
  const row = { id: 'site', value: next, updated_at: new Date().toISOString() };
  if (await db.get('settings', 'site')) await db.update('settings', 'site', row); else await db.insert('settings', row);
  siteCache = next;
  return next;
}

/* ---------- email account ---------- */
// Dashboard settings win over .env values, so the site owner never has to edit files.
async function getEmail() {
  if (!emailCache) {
    const row = await db.get('settings', 'email');
    const v = row?.value || {};
    const pass = v.pass_enc ? decrypt(v.pass_enc) : '';
    const resendKey = v.resend_enc ? decrypt(v.resend_enc) : '';
    emailCache = {
      provider: v.provider || (config.mail.resendKey ? 'resend' : config.mail.smtp.user ? 'smtp' : 'none'),
      host: v.host || config.mail.smtp.host || 'smtp.gmail.com',
      port: Number(v.port) || config.mail.smtp.port || 465,
      secure: v.secure !== undefined ? Boolean(v.secure) : config.mail.smtp.secure,
      user: v.user || config.mail.smtp.user,
      pass: v.pass_enc ? pass : config.mail.smtp.pass,
      resendKey: v.resend_enc ? resendKey : config.mail.resendKey,
      from: v.from || config.mail.from,
      fromName: v.from_name || 'Freeport Safaris',
      footerNote: v.footer_note ?? 'Karibu! We look forward to showing you the Pearl of Africa.',
      secretLost: pass === null || resendKey === null,
      source: row ? 'dashboard' : 'env',
    };
  }
  return emailCache;
}

async function saveEmail(input) {
  const row = await db.get('settings', 'email');
  const prev = row?.value || {};
  const provider = ['gmail', 'smtp', 'resend', 'none'].includes(input.provider) ? input.provider : 'gmail';
  const value = {
    provider,
    host: provider === 'gmail' ? 'smtp.gmail.com' : String(input.host || '').trim().slice(0, 200),
    port: provider === 'gmail' ? 465 : Number(input.port) || 465,
    secure: provider === 'gmail' ? true : input.secure !== false,
    user: String(input.user || '').trim().slice(0, 200),
    from: String(input.from || '').trim().slice(0, 200),
    from_name: String(input.from_name || 'Freeport Safaris').trim().slice(0, 80),
    footer_note: input.footer_note !== undefined ? String(input.footer_note).trim().slice(0, 600) : (prev.footer_note ?? 'Karibu! We look forward to showing you the Pearl of Africa.'),
    // Blank password field = keep the saved one. Gmail shows app passwords with spaces; strip them.
    pass_enc: input.pass ? encrypt(String(input.pass).replace(/\s+/g, '')) : prev.pass_enc || '',
    resend_enc: input.resend_key ? encrypt(String(input.resend_key).trim()) : prev.resend_enc || '',
  };
  const doc = { id: 'email', value, updated_at: new Date().toISOString() };
  if (row) await db.update('settings', 'email', doc); else await db.insert('settings', doc);
  emailCache = null;
  return getEmail();
}

const clearCache = () => { siteCache = null; emailCache = null; };

module.exports = { DEFAULT_SITE, getSite, saveSite, getEmail, saveEmail, clearCache };
