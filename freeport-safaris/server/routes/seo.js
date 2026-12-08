'use strict';
// Search engine files: /robots.txt and /sitemap.xml (every page, tour and blog post).
const express = require('express');
const config = require('../config');
const { db } = require('../db');

const router = express.Router();
const PAGES = ['/', '/tours', '/destinations', '/activities', '/about', '/vehicles', '/gallery', '/blog', '/contact', '/quote',
  '/travel-guide', '/visa', '/travel-facts', '/faq', '/payments', '/terms', '/operators', '/compare', '/privacy'];
const xmlEsc = (s) => String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));

router.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /admin/\nDisallow: /admin-login\nDisallow: /api/\nDisallow: /wishlist\n\nSitemap: ${config.siteUrl}/sitemap.xml\n`);
});

router.get('/sitemap.xml', async (req, res) => {
  const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : undefined);
  const urls = PAGES.map((p) => ({ loc: `${config.siteUrl}${p === '/' ? '/' : `${p}.html`}`, priority: p === '/' ? '1.0' : '0.7' }));
  for (const t of await db.all('tours', { where: { active: true } })) {
    urls.push({ loc: `${config.siteUrl}/tours.html?tour=${encodeURIComponent(t.slug)}`, lastmod: day(t.updated_at), priority: '0.9' });
  }
  for (const p of await db.all('posts', { where: { published: true } })) {
    urls.push({ loc: `${config.siteUrl}/post.html?slug=${encodeURIComponent(p.slug)}`, lastmod: day(p.updated_at || p.published_at), priority: '0.6' });
  }
  const body = urls.map((u) => `  <url><loc>${xmlEsc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<priority>${u.priority}</priority></url>`).join('\n');
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
});

module.exports = router;
