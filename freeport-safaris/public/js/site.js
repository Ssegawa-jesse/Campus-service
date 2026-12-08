/* Freeport Safaris - shared helpers, header/footer, booking modal, WhatsApp and Freeport AI */
(() => {
  'use strict';

  const COMPANY = {
    name: 'Freeport Safaris East African Ltd',
    ceo: 'Gebukoba Brian',
    manager: 'Ssegawa Jesse',
    emails: ['brianlezen@gmail.com', 'ssegawajesse@gmail.com'],
    phones: [{ label: '+256 784 857562', tel: '+256784857562', wa: '256784857562' }, { label: '+256 741 141433', tel: '+256741141433', wa: '256741141433' }],
    location: 'Kampala, Uganda',
  };

  /* ---------- helpers ---------- */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => `USD ${Number(n || 0).toLocaleString('en-US')}`;
  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const qs = (k) => new URLSearchParams(location.search).get(k);
  const today = () => new Date().toISOString().slice(0, 10);

  async function api(path, { method = 'GET', body, headers = {} } = {}) {
    const opts = { method, headers: { ...headers } };
    if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    let res;
    try { res = await fetch(path, opts); } catch { throw new Error('Network error. Please check your connection and try again.'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  function toast(message, type = 'success') {
    let box = document.querySelector('.toast-container');
    if (!box) { box = document.createElement('div'); box.className = 'toast-container position-fixed top-0 end-0 p-3'; document.body.appendChild(box); }
    const el = document.createElement('div');
    el.className = `toast align-items-center text-bg-${type === 'error' ? 'danger' : 'success'} border-0`;
    el.setAttribute('role', 'status');
    el.innerHTML = `<div class="d-flex"><div class="toast-body">${esc(message)}</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>`;
    box.appendChild(el);
    const t = new bootstrap.Toast(el, { delay: 5000 });
    t.show();
    el.addEventListener('hidden.bs.toast', () => el.remove());
  }

  // Serialises a form, disables its submit button while sending, and shows feedback.
  async function submitForm(form, path, extra = {}) {
    if (!form.checkValidity()) { form.classList.add('was-validated'); return null; }
    const btn = form.querySelector('[type=submit]');
    const label = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Sending…'; }
    try {
      const body = { ...Object.fromEntries(new FormData(form).entries()), ...extra };
      const data = await api(path, { method: 'POST', body });
      form.reset();
      form.classList.remove('was-validated');
      return data;
    } catch (e) {
      toast(e.message, 'error');
      return null;
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = label; }
    }
  }

  const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

  /* ---------- compare trips (saved in this browser only) ---------- */
  const COMPARE_KEY = 'fs-compare';
  const getCompare = () => { try { return JSON.parse(localStorage.getItem(COMPARE_KEY) || '[]'); } catch { return []; } };
  const setCompare = (ids) => { try { localStorage.setItem(COMPARE_KEY, JSON.stringify(ids.slice(0, 4))); } catch { /* storage unavailable */ } updateCompareBar(); };
  function updateCompareBar() {
    const ids = getCompare();
    document.querySelectorAll('[data-compare]').forEach((b) => {
      const on = ids.includes(b.dataset.compare);
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on);
      b.title = on ? 'Remove from compare' : 'Add to compare';
    });
    let bar = document.getElementById('compareBar');
    if (!bar) {
      bar = document.createElement('a');
      bar.id = 'compareBar';
      bar.href = '/compare.html';
      bar.className = 'compare-bar btn btn-green shadow';
      document.body.appendChild(bar);
    }
    const html = `<i class="bi bi-layout-three-columns me-1"></i>Compare trips (${ids.length})`;
    if (bar.innerHTML !== html) bar.innerHTML = html; // avoid DOM churn (a MutationObserver watches the page)
    bar.classList.toggle('d-none', !ids.length || document.body.dataset.page === 'compare');
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-compare]');
    if (!b) return;
    e.preventDefault();
    const ids = getCompare();
    const id = b.dataset.compare;
    if (ids.includes(id)) setCompare(ids.filter((x) => x !== id));
    else if (ids.length >= 4) toast('You can compare up to 4 trips. Remove one first.', 'error');
    else { setCompare([...ids, id]); toast('Added to compare. Use the "Compare trips" button to see them side by side.'); }
  });

  /* ---------- activities, found automatically in each tour's text and day plan ---------- */
  const ph = (n) => `/img/photos/${n}.jpg`;
  const ACTIVITIES = [
    { key: 'gorilla-trekking', label: 'Gorilla trekking', icon: '🦍', color: '#1B4332', re: /gorilla/i, image: ph('mountain-gorilla'), text: 'Spend an unforgettable hour with a habituated mountain gorilla family in Bwindi, Mgahinga or Volcanoes National Park.' },
    { key: 'chimpanzee-tracking', label: 'Chimpanzee tracking', icon: '🐒', color: '#2D6A4F', re: /chimp/i, image: ph('gorilla-trekking-hikers'), text: 'Follow rangers through Kibale or Nyungwe forest to find noisy, playful chimpanzee families.' },
    { key: 'game-drives', label: 'Game drives', icon: '🚙', color: '#BC6C25', re: /game drive|big five|big 5|tree-climbing lion/i, image: ph('game-drive-lions'), text: 'Search for lions, elephants, giraffes and buffalo from a pop-up roof 4x4 on the savanna.' },
    { key: 'boat-cruises', label: 'Boat cruises', icon: '⛵', color: '#1d6fa5', re: /boat|cruise|launch|dhow/i, image: ph('kazinga-channel-elephants'), text: 'Glide past hippos, crocodiles and elephants on the Nile, the Kazinga Channel or Lake Mburo.' },
    { key: 'waterfalls', label: 'Waterfalls', icon: '💧', color: '#0e7c86', re: /waterfall|falls\b/i, image: ph('top-of-murchison-falls'), text: 'Feel the spray at Murchison Falls and hike behind the three waterfalls of Sipi.' },
    { key: 'hiking', label: 'Hiking & mountains', icon: '🥾', color: '#6b4a1f', re: /hik|summit|climb|nature walk|wetland walk|mountain trek|peak/i, image: ph('wagagai-peak'), text: 'From gentle nature walks to the summits of Mount Elgon and the Rwenzori Mountains.' },
    { key: 'rhino-tracking', label: 'Rhino tracking', icon: '🦏', color: '#5f6b64', re: /rhino tracking|ziwa/i, image: ph('safari-vans-road'), text: 'Walk with rangers to see white rhinos up close at Ziwa Rhino Sanctuary.' },
    { key: 'birding', label: 'Birding', icon: '🐦', color: '#7a5c00', re: /bird|shoebill/i, image: ph('sipi-falls-view'), text: 'More than 1,000 species in Uganda, including the rare shoebill stork.' },
    { key: 'culture', label: 'Culture & communities', icon: '🏘️', color: '#8e3b2f', re: /cultur|communit|village|batwa|maasai|drumm|city tour|market/i, image: ph('welcome-to-uganda'), text: 'Meet local communities, visit markets, royal sites and traditional villages.' },
    { key: 'adventure', label: 'Rafting & adventure', icon: '🌊', color: '#0b5394', re: /raft|kayak|quad|abseil/i, image: ph('waterfall-close-up'), text: 'White-water rafting on the Nile, quad biking, kayaking and abseiling.' },
    { key: 'equator', label: 'Equator stop', icon: '🌍', color: '#2e7d32', re: /equator/i, image: ph('equator-uganda'), text: 'Stand in both hemispheres at once at the Equator line, a favourite photo stop.' },
    { key: 'canoeing', label: 'Canoeing', icon: '🛶', color: '#00695c', re: /canoe/i, image: ph('misty-forest-sunrise'), text: 'Paddle among the islands of Lake Bunyonyi or through the papyrus of Mabamba Swamp.' },
    { key: 'coffee', label: 'Coffee tour', icon: '☕', color: '#4e342e', re: /coffee/i, image: ph('sipi-falls-hikers'), text: 'Learn how Ugandan coffee is grown, roasted and brewed with local farmers.' },
    { key: 'beach', label: 'Beach & islands', icon: '🏖️', color: '#c27c0e', re: /beach|snorkel|spice/i, image: '/img/scenes/lake.svg', text: 'Relax on the white sand of Zanzibar after your safari.' },
    { key: 'scenic-flights', label: 'Scenic flights', icon: '✈️', color: '#37474f', re: /fly-in|scenic flight|domestic flight|fly to|fly back/i, image: ph('misty-forest-sunrise'), text: 'Save time with short domestic flights between Entebbe and the parks.' },
  ];
  function tourActivities(t) {
    const days = t.itinerary || [];
    const text = [t.title, t.summary, t.description, t.category, ...(t.highlights || []), ...days.flatMap((d) => [d.title, d.destination, d.details, ...(d.activities || [])])].join(' \n ');
    return ACTIVITIES.filter((a) => a.re.test(text));
  }
  const activityBadge = (a, small = false) => `<a class="act-badge ${small ? 'act-sm' : ''}" style="--act:${a.color}" href="/activities.html#${a.key}" title="${esc(a.label)}"><span aria-hidden="true">${a.icon}</span> ${esc(a.label)}</a>`;

  const badgeClass = (b) => ({ 'best seller': 'bg-danger', 'best value': 'bg-success', 'best price': 'bg-info text-dark', 'editor choice': 'bg-primary', 'deal of the day': 'bg-warning text-dark' }[String(b).toLowerCase()] || 'bg-dark');

  /* ---------- wishlist (saved in this browser only) ---------- */
  const WISH_KEY = 'fs-wishlist';
  const getWish = () => { try { return JSON.parse(localStorage.getItem(WISH_KEY) || '[]'); } catch { return []; } };
  const setWish = (ids) => { try { localStorage.setItem(WISH_KEY, JSON.stringify(ids.slice(0, 50))); } catch { /* storage unavailable */ } updateWish(); };
  function updateWish() {
    const ids = getWish();
    document.querySelectorAll('[data-wish]').forEach((b) => {
      const on = ids.includes(b.dataset.wish);
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on);
      const cls = `bi ${on ? 'bi-heart-fill' : 'bi-heart'}`;
      if (b.querySelector('i').className !== cls) b.querySelector('i').className = cls;
    });
    document.querySelectorAll('.wish-count').forEach((el) => { const t = String(ids.length || ''); if (el.textContent !== t) el.textContent = t; });
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-wish]');
    if (!b) return;
    e.preventDefault();
    const ids = getWish();
    if (ids.includes(b.dataset.wish)) setWish(ids.filter((x) => x !== b.dataset.wish));
    else { setWish([...ids, b.dataset.wish]); toast('Saved to your wishlist.'); }
  });
  const ratingStars = (r, n) => (r ? `<span class="stars small" title="${r} out of 5">${'★'.repeat(Math.round(r))}${'☆'.repeat(5 - Math.round(r))}</span> <small class="text-muted">${r} (${n})</small>` : '');

  function tourCard(t) {
    const url = `/tours.html?tour=${encodeURIComponent(t.slug)}`;
    return `<div class="col-md-6 col-lg-4"><article class="card tour-card">
      <a class="card-img-wrap d-block" href="${url}">
        <img src="${esc(t.cover_image)}" alt="${esc(t.title)}" loading="lazy">
        <span class="badge badge-cat rounded-pill">${esc(t.country)}</span>
        <span class="badge badge-days rounded-pill"><i class="bi bi-clock me-1"></i>${t.duration_days} ${t.duration_days === 1 ? 'Day' : 'Days'}</span>
        ${t.badge ? `<span class="tour-ribbon badge ${badgeClass(t.badge)}">${esc(t.badge)}</span>` : ''}
      </a>
      <button class="wish-btn" data-wish="${esc(t.id)}" aria-pressed="false" aria-label="Save ${esc(t.title)} to wishlist"><i class="bi bi-heart"></i></button>
      <div class="card-body d-flex flex-column p-4">
        <div class="meta mb-1 d-flex flex-wrap gap-x-3 column-gap-3"><span><i class="bi bi-geo-alt-fill text-terra me-1"></i>${esc(t.destination)}</span>${t.group_size ? `<span><i class="bi bi-people-fill text-terra me-1"></i>${esc(t.group_size)}</span>` : ''}</div>
        <h3 class="card-title h5"><a class="text-reset text-decoration-none" href="${url}">${esc(t.title)}</a></h3>
        ${t.rating ? `<div class="mb-1">${ratingStars(t.rating, t.review_count)}</div>` : ''}
        <p class="text-muted small flex-grow-1">${esc(t.summary)}</p>
        <div class="act-row mb-2">${(() => { const acts = tourActivities(t); return acts.slice(0, 4).map((x) => activityBadge(x, true)).join('') + (acts.length > 4 ? `<span class="act-badge act-sm act-more">+${acts.length - 4}</span>` : ''); })()}</div>
        <div class="small mb-2">${t.style ? `<span class="badge rounded-pill text-bg-light border me-1">${esc(t.style)}</span>` : ''}<span class="badge rounded-pill text-bg-light border">${esc(t.category)}</span></div>
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-1">
          <div class="price text-nowrap">${money(t.price_usd)} <small>/ person</small></div>
          <div class="d-flex gap-2">
            <button class="btn btn-sm btn-outline-secondary compare-btn" data-compare="${esc(t.id)}" aria-pressed="false" title="Add to compare" aria-label="Add ${esc(t.title)} to compare"><i class="bi bi-layout-three-columns"></i></button>
            <a href="${url}" class="btn btn-sm btn-outline-green text-nowrap">Details</a>
            <button class="btn btn-sm btn-terra text-nowrap" data-book="${esc(t.id)}">Book Now</button>
          </div>
        </div>
      </div></article></div>`;
  }

  // Team cards used on the home and about pages.
  const initials = (n) => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  const waNum = (p) => String(p || '').replace(/[^\d]/g, '').replace(/^0/, '256');
  function teamCard(m) {
    return `<div class="col-md-6 col-lg-4"><div class="team-card">
      <div class="avatar">${m.photo ? `<img src="${esc(m.photo)}" alt="${esc(m.name)}">` : esc(initials(m.name))}</div>
      <h3 class="h5 mb-1">${esc(m.name)}</h3>${m.title ? `<div class="role mb-3">${esc(m.title)}</div>` : ''}
      ${m.bio ? `<p class="small text-muted">${esc(m.bio)}</p>` : ''}
      <a href="mailto:${esc(m.email)}" class="d-block small"><i class="bi bi-envelope me-1"></i>${esc(m.email)}</a>
      ${m.phone ? `<a href="https://wa.me/${waNum(m.phone)}" target="_blank" rel="noopener" class="d-block small"><i class="bi bi-whatsapp me-1"></i>${esc(m.phone)}</a>` : ''}
    </div></div>`;
  }

  /* ---------- header & footer ---------- */
  const COUNTRIES = ['Uganda', 'Rwanda', 'Kenya', 'Tanzania', 'Zanzibar', 'Burundi'];
  const STYLES = ['Luxury', 'Midrange', 'Budget', 'Family', 'Honeymoon', 'Fly-in', 'Birding'];

  function renderHeader() {
    const el = document.getElementById('site-header');
    if (!el) return;
    const page = document.body.dataset.page;
    const link = (href, label, key) => `<li class="nav-item"><a class="nav-link ${page === key ? 'active' : ''}" href="${href}" ${page === key ? 'aria-current="page"' : ''}>${label}</a></li>`;
    const drop = (label, key, items) => `<li class="nav-item dropdown">
      <a class="nav-link dropdown-toggle ${[].concat(key).includes(page) ? 'active' : ''}" href="#" role="button" data-bs-toggle="dropdown" aria-expanded="false">${label}</a>
      <ul class="dropdown-menu shadow border-0">${items.map((i) => {
        if (i === '-') return '<li><hr class="dropdown-divider"></li>';
        if (typeof i === 'string') return `<li><h6 class="dropdown-header">${i.slice(1)}</h6></li>`;
        return `<li><a class="dropdown-item" href="${i[0]}">${i[1]}</a></li>`;
      }).join('')}</ul></li>`;
    el.innerHTML = `
      <div class="topbar py-2 d-none d-md-block"><div class="container d-flex justify-content-between align-items-center">
        <div class="d-flex gap-4">
          <a href="tel:${COMPANY.phones[0].tel}"><i class="bi bi-telephone-fill me-1"></i>${COMPANY.phones[0].label}</a>
          <a href="tel:${COMPANY.phones[1].tel}" class="d-none d-lg-inline"><i class="bi bi-telephone-fill me-1"></i>${COMPANY.phones[1].label}</a>
          <a href="mailto:${COMPANY.emails[0]}"><i class="bi bi-envelope-fill me-1"></i>${COMPANY.emails[0]}</a>
        </div>
        <div class="d-flex gap-3 align-items-center">
          <form class="top-search" action="/tours.html" role="search"><label for="topQ" class="visually-hidden">Search tours</label><input id="topQ" name="q" placeholder="Search safaris…"><button aria-label="Search"><i class="bi bi-search"></i></button></form>
          <a href="/wishlist.html" title="My wishlist"><i class="bi bi-heart me-1"></i>Wishlist <span class="wish-count badge rounded-pill bg-warning text-dark"></span></a>
          <a href="/payments.html"><i class="bi bi-credit-card me-1"></i>Make a payment</a>
          <a href="/admin/login" class="top-login"><i class="bi bi-person-circle me-1"></i>Login</a>
          <label class="visually-hidden" for="langSel">Language</label>
          <select id="langSel" class="lang-select" aria-label="Translate this page">
            <option value="">🌐 English</option><option value="fr">Français</option><option value="de">Deutsch</option><option value="es">Español</option><option value="it">Italiano</option><option value="nl">Nederlands</option><option value="pt">Português</option><option value="ru">Русский</option><option value="zh-CN">中文</option><option value="ar">العربية</option><option value="sw">Kiswahili</option>
          </select>
        </div>
      </div></div>
      <nav class="navbar navbar-expand-xl site-nav sticky-top py-2"><div class="container">
        <a class="navbar-brand d-flex align-items-center gap-2" href="/">
          <img class="site-logo" src="/img/logo.webp" alt="Freeport Safaris logo" width="58" height="58">
          <span class="brand-text"><strong>Freeport Safaris</strong><small>East African Ltd</small></span>
        </a>
        <button class="navbar-toggler border-0" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav" aria-controls="mainNav" aria-expanded="false" aria-label="Toggle navigation"><span class="navbar-toggler-icon"></span></button>
        <div class="collapse navbar-collapse" id="mainNav">
          <ul class="navbar-nav ms-auto align-items-xl-center gap-xl-1">
            ${link('/', 'Home', 'home')}
            ${drop('About Us', ['about', 'vehicles', 'gallery', 'operators'], [['/about.html', 'Who we are'], ['/about.html#team', 'Our team'], ['/vehicles.html', 'Safari vehicles'], ['/gallery.html', 'Safari gallery'], ['/#reviews', 'Client reviews'], '-', ['/operators.html', 'Become a partner operator']])}
            ${drop('Safaris &amp; Tours', ['tours', 'compare', 'activities'], [['/tours.html', 'All safaris &amp; tours'], '#By country', ...COUNTRIES.map((c) => [`/tours.html?country=${c}`, `${c} safaris`]), '#By type', ...STYLES.map((t) => [`/tours.html?style=${t}`, `${t} safaris`]), '-', ['/activities.html', '<i class="bi bi-grid me-1"></i>Activities'], ['/compare.html', '<i class="bi bi-layout-three-columns me-1"></i>Compare trips']])}
            ${link('/destinations.html', 'Destinations', 'destinations')}
            ${drop('Travel Advice', ['travel', 'faq', 'visa', 'facts'], [['/visa.html', 'Visa application guide'], ['/travel-guide.html', 'Travel guide'], ['/travel-facts.html', 'East African travel facts'], ['/travel-guide.html#packing', 'Safari packing list'], ['/faq.html', 'FAQs about Uganda safaris'], ['/compare.html', 'Compare our trips'], ['/payments.html', 'Our payment methods']])}
            ${link('/blog.html', 'Blog', 'blog')}
            ${drop('Contact', ['contact', 'quote', 'payments', 'terms'], [['/contact.html', 'Contact us'], ['/quote.html', 'Request a quote'], ['/payments.html', 'Payment methods'], ['/terms.html', 'Booking conditions']])}
            <li class="nav-item ms-xl-2 mt-2 mt-xl-0 d-flex gap-2">
              <a class="btn btn-terra text-nowrap" href="/quote.html"><i class="bi bi-chat-square-text me-1"></i>Request a Quote</a>
              <button class="btn btn-outline-green d-xl-none d-xxl-inline-block" data-book=""><i class="bi bi-calendar-check me-1"></i>Book</button>
            </li>
            <li class="nav-item d-md-none mt-2"><a class="nav-link" href="/admin/login"><i class="bi bi-person-circle me-1"></i>Staff &amp; operator login</a></li>
          </ul>
        </div>
      </div></nav>`;
    el.style.display = 'contents';
  }

  function renderFooter() {
    const el = document.getElementById('site-footer');
    if (!el) return;
    el.className = 'site-footer pt-5';
    el.innerHTML = `<div class="container">
      <div class="trust-row row g-3 pb-4 mb-4">
        ${[['bi-shield-check', 'Book with confidence', 'Local Ugandan company, clear prices'], ['bi-truck-front', 'Private 4x4 vehicles', 'Pop-up roofs and window seats'], ['bi-credit-card', 'Easy payments', 'Bank, mobile money or card'], ['bi-headset', '24/7 support', 'Call, WhatsApp or email us']]
          .map(([i, t, d]) => `<div class="col-6 col-lg-3 d-flex gap-3 align-items-center"><i class="bi ${i} fs-2 text-warning"></i><div><strong class="text-white d-block">${t}</strong><small>${d}</small></div></div>`).join('')}
      </div>
      <div class="row g-4 pb-4">
        <div class="col-lg-3">
          <img src="/img/logo.webp" alt="Freeport Safaris logo" class="footer-logo site-logo mb-3" width="84" height="84">
          <h5>${COMPANY.name}</h5>
          <p class="small">Tailor-made gorilla treks, wildlife safaris and cultural adventures across East Africa, planned by a local team who love what they do.</p>
          <div class="social">
            ${COMPANY.phones.map((p) => `<a href="https://wa.me/${p.wa}" target="_blank" rel="noopener" aria-label="WhatsApp ${p.label}"><i class="bi bi-whatsapp"></i></a>`).join('')}
            <a href="mailto:${COMPANY.emails[0]}" aria-label="Email us"><i class="bi bi-envelope"></i></a>
          </div>
        </div>
        <div class="col-6 col-md-4 col-lg-2">
          <h5 class="h6">General</h5>
          <ul class="list-unstyled small lh-lg">
            <li><a href="/about.html">About us</a></li><li><a href="/#reviews">Our reviews</a></li><li><a href="/tours.html?badge=Deal%20of%20the%20day">Best deals</a></li>
            <li><a href="/terms.html">Booking conditions</a></li><li><a href="/visa.html">Visa application help</a></li><li><a href="/privacy.html">Privacy policy</a></li><li><a href="/wishlist.html">My wishlist</a></li>
            <li><a href="/travel-guide.html#packing">Safari packing list</a></li><li><a href="/about.html#why">Why travel with us</a></li><li><a href="/faq.html">FAQs</a></li>
          </ul>
        </div>
        <div class="col-6 col-md-4 col-lg-2">
          <h5 class="h6">Safaris by type</h5>
          <ul class="list-unstyled small lh-lg">${STYLES.map((t) => `<li><a href="/tours.html?style=${t}">${t} safaris</a></li>`).join('')}
            <li><a href="/activities.html">Activities</a></li><li><a href="/compare.html">Compare trips</a></li></ul>
        </div>
        <div class="col-6 col-md-4 col-lg-2">
          <h5 class="h6">Destinations</h5>
          <ul class="list-unstyled small lh-lg">${COUNTRIES.map((c) => `<li><a href="/destinations.html#${c.toLowerCase()}">${c}</a></li>`).join('')}</ul>
          <h5 class="h6 mt-3">Partners</h5>
          <ul class="list-unstyled small lh-lg"><li><a href="/operators.html">Become our partner</a></li></ul>
        </div>
        <div class="col-md-8 col-lg-3">
          <h5 class="h6">Talk to us</h5>
          <ul class="list-unstyled small lh-lg">
            <li><i class="bi bi-person-badge me-2 text-warning"></i>CEO: ${COMPANY.ceo}</li>
            <li><i class="bi bi-person-gear me-2 text-warning"></i>Manager: ${COMPANY.manager}</li>
            ${COMPANY.phones.map((p) => `<li><i class="bi bi-telephone me-2 text-warning"></i><a href="tel:${p.tel}">${p.label}</a> &middot; <a href="https://wa.me/${p.wa}" target="_blank" rel="noopener">WhatsApp</a></li>`).join('')}
            ${COMPANY.emails.map((e) => `<li><i class="bi bi-envelope me-2 text-warning"></i><a href="mailto:${e}">${e}</a></li>`).join('')}
            <li><i class="bi bi-geo-alt me-2 text-warning"></i>${COMPANY.location}</li>
          </ul>
          <h5 class="h6 mt-3">Make payments</h5>
          <p class="small mb-1">Bank transfer, mobile money or card.</p>
          <a href="/payments.html" class="btn btn-sm btn-terra">How to pay</a>
        </div>
      </div>
      <div class="bottom py-3 d-flex flex-column flex-md-row justify-content-between gap-2">
        <span>&copy; ${new Date().getFullYear()} ${COMPANY.name}. All rights reserved.</span>
        <span><a href="/terms.html">Booking conditions</a> &middot; <a href="/operators.html">Partner operators</a> &middot; <a href="/admin/login">Staff &amp; operator login</a></span>
      </div></div>`;
  }

  /* ---------- booking modal ---------- */
  let toursCache = null;
  const getTours = async () => (toursCache ||= await api('/api/tours'));

  function ensureBookingModal() {
    if (document.getElementById('bookingModal')) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = `<div class="modal fade" id="bookingModal" tabindex="-1" aria-labelledby="bookingTitle" aria-hidden="true"><div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable"><div class="modal-content">
      <div class="modal-header"><h2 class="modal-title h4" id="bookingTitle"><i class="bi bi-calendar-check text-terra me-2"></i>Book your safari</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
      <div class="modal-body">
        <div id="bookingSuccess" class="text-center py-4 d-none">
          <i class="bi bi-check-circle-fill text-success" style="font-size:3.5rem"></i>
          <h3 class="mt-3">Booking received!</h3>
          <p class="mb-1">Your reference is <strong id="bookingRef"></strong>.</p>
          <p class="text-muted">A confirmation email is on its way. Our team will confirm your dates within 24 hours.</p>
          <a class="btn btn-success mt-2" target="_blank" rel="noopener" id="bookingWa"><i class="bi bi-whatsapp me-1"></i>Chat with us on WhatsApp</a>
        </div>
        <form id="bookingForm" class="row g-3" novalidate>
          <div class="hp-field" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></div>
          <div class="col-12"><label class="form-label" for="bkTour">Tour package *</label><select class="form-select" id="bkTour" name="tour_id" required><option value="">Loading tours…</option></select><div class="invalid-feedback">Please choose a tour.</div></div>
          <div class="col-md-6"><label class="form-label" for="bkName">Full name *</label><input class="form-control" id="bkName" name="full_name" required maxlength="120" autocomplete="name"><div class="invalid-feedback">Please enter your name.</div></div>
          <div class="col-md-6"><label class="form-label" for="bkEmail">Email *</label><input type="email" class="form-control" id="bkEmail" name="email" required maxlength="200" autocomplete="email"><div class="invalid-feedback">Please enter a valid email.</div></div>
          <div class="col-md-6"><label class="form-label" for="bkPhone">Phone / WhatsApp *</label><input type="tel" class="form-control" id="bkPhone" name="phone" required maxlength="40" placeholder="+256 7XX XXX XXX" autocomplete="tel"><div class="invalid-feedback">Please enter a phone number.</div></div>
          <div class="col-md-6"><label class="form-label" for="bkDate">Travel date *</label><input type="date" class="form-control" id="bkDate" name="travel_date" required><div class="invalid-feedback">Please choose a date (today or later).</div></div>
          <div class="col-6 col-md-3"><label class="form-label" for="bkAdults">Adults *</label><input type="number" class="form-control" id="bkAdults" name="adults" min="1" max="50" value="2" required></div>
          <div class="col-6 col-md-3"><label class="form-label" for="bkKids">Children</label><input type="number" class="form-control" id="bkKids" name="children" min="0" max="50" value="0"></div>
          <div class="col-md-6 d-flex align-items-end"><div class="w-100 p-3 rounded-3 bg-cream small" id="bkEstimate">Choose a tour to see the estimated price.</div></div>
          <div class="col-12"><label class="form-label" for="bkNotes">Special requests</label><textarea class="form-control" id="bkNotes" name="special_requests" rows="3" maxlength="2000" placeholder="Dietary needs, accommodation level, airport pick-up, celebrations…"></textarea></div>
          <div class="col-12 d-flex flex-column flex-sm-row gap-2 justify-content-between align-items-sm-center">
            <small class="text-muted">No payment needed now. We'll confirm availability first.</small>
            <button type="submit" class="btn btn-terra btn-lg"><i class="bi bi-send me-1"></i>Send booking request</button>
          </div>
        </form>
      </div></div></div></div>`;
    document.body.appendChild(wrap.firstElementChild);

    const form = document.getElementById('bookingForm');
    const dateEl = document.getElementById('bkDate');
    dateEl.min = today();
    const update = async () => {
      const tours = await getTours();
      const t = tours.find((x) => x.id === form.tour_id.value);
      const adults = Number(form.adults.value) || 0;
      const kids = Number(form.children.value) || 0;
      document.getElementById('bkEstimate').innerHTML = t
        ? `<strong>Estimated from ${money(t.price_usd * (adults + kids))}</strong><br><span class="text-muted">${money(t.price_usd)} × ${adults + kids} traveller(s) · ${t.duration_days} day(s). Final price confirmed by our team.</span>`
        : 'Choose a tour to see the estimated price.';
    };
    ['change', 'input'].forEach((ev) => form.addEventListener(ev, update));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (dateEl.value && dateEl.value < today()) dateEl.setCustomValidity('past'); else dateEl.setCustomValidity('');
      const data = await submitForm(form, '/api/bookings');
      if (!data) return;
      form.classList.add('d-none');
      document.getElementById('bookingRef').textContent = data.reference;
      document.getElementById('bookingWa').href = `https://wa.me/${COMPANY.phones[0].wa}?text=${encodeURIComponent(`Hello Freeport Safaris, I just sent booking ${data.reference}.`)}`;
      document.getElementById('bookingSuccess').classList.remove('d-none');
    });
    document.getElementById('bookingModal').addEventListener('hidden.bs.modal', () => {
      form.classList.remove('d-none');
      document.getElementById('bookingSuccess').classList.add('d-none');
    });
  }

  async function openBooking(tourId = '', prefill = {}) {
    ensureBookingModal();
    const modal = bootstrap.Modal.getOrCreateInstance('#bookingModal');
    modal.show();
    const select = document.getElementById('bkTour');
    try {
      const tours = await getTours();
      select.innerHTML = `<option value="">Select a tour…</option>${tours.map((t) => `<option value="${esc(t.id)}">${esc(t.title)} · ${money(t.price_usd)}</option>`).join('')}`;
      select.value = tourId || '';
    } catch (e) { select.innerHTML = '<option value="">Could not load tours</option>'; }
    const f = document.getElementById('bookingForm');
    if (prefill.date && prefill.date >= today()) f.travel_date.value = prefill.date;
    if (prefill.guests) f.adults.value = prefill.guests;
    f.dispatchEvent(new Event('change'));
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-book]');
    if (!b) return;
    e.preventDefault();
    openBooking(b.dataset.book, { date: qs('date'), guests: qs('guests') });
  });

  /* ---------- WhatsApp + Freeport AI ---------- */
  function linkify(text) {
    return esc(text)
      .replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
      .replace(/(^|[\s(])(\/(?:tours|contact|blog|post)\.html[^\s<]*[^\s<.,;:!?)\]])/g, '$1<a href="$2">$2</a>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }

  function renderFloating() {
    const stack = document.createElement('div');
    stack.className = 'float-stack';
    stack.innerHTML = `
      <div class="wa-menu" id="waMenu" role="menu">
        <div class="small fw-bold px-2 pb-1 text-muted">Chat with us on WhatsApp</div>
        ${COMPANY.phones.map((p, i) => `<a role="menuitem" data-wa="${p.wa}" href="https://wa.me/${p.wa}" target="_blank" rel="noopener"><span class="wa-avatar"><i class="bi bi-whatsapp"></i></span><span><strong>${i ? COMPANY.manager : COMPANY.ceo}</strong><br><small class="text-muted">${p.label} · usually replies in minutes</small></span></a>`).join('')}
      </div>
      <button class="float-btn msg" id="msgBtn" aria-label="Send us a message" title="Send us a message"><i class="bi bi-envelope-paper-heart"></i></button>
      <button class="wa-pill" id="waBtn" aria-label="WhatsApp us" aria-expanded="false" aria-controls="waMenu"><span class="wa-label">WhatsApp us</span><span class="wa-icon"><i class="bi bi-whatsapp"></i></span></button>
      <button class="float-btn ai" id="aiBtn" aria-label="Open Freeport AI assistant" aria-expanded="false" aria-controls="aiPanel"><i class="bi bi-stars"></i><span class="pulse"></span></button>`;
    document.body.appendChild(stack);

    const panel = document.createElement('section');
    panel.className = 'ai-panel';
    panel.id = 'aiPanel';
    panel.setAttribute('aria-label', 'Freeport AI assistant');
    panel.innerHTML = `
      <div class="ai-head"><img src="/img/logo.webp" alt=""><div class="flex-grow-1"><strong>Freeport AI</strong><br><small>Your safari planning assistant</small></div>
        <button class="btn btn-sm text-white" id="aiClose" aria-label="Close assistant"><i class="bi bi-x-lg"></i></button></div>
      <div class="ai-body" id="aiBody" aria-live="polite"></div>
      <div class="ai-foot">
        <form id="aiForm" class="d-flex gap-2"><label for="aiInput" class="visually-hidden">Ask Freeport AI</label>
          <textarea id="aiInput" class="form-control" rows="1" maxlength="2000" placeholder="Ask about tours, prices, permits…"></textarea>
          <button class="btn btn-green px-3" type="submit" aria-label="Send"><i class="bi bi-send-fill"></i></button></form>
        <div class="ai-handoff d-flex justify-content-between mt-2">
          <a href="#" id="aiEmail"><i class="bi bi-envelope me-1"></i>Email this chat to our team</a>
          <a href="https://wa.me/${COMPANY.phones[0].wa}" target="_blank" rel="noopener"><i class="bi bi-whatsapp me-1"></i>WhatsApp</a>
        </div>
        <form id="aiHandoff" class="mt-2 d-none row g-2" novalidate>
          <div class="hp-field" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"></div>
          <div class="col-6"><input class="form-control form-control-sm" name="name" placeholder="Your name" required maxlength="120" aria-label="Your name"></div>
          <div class="col-6"><input class="form-control form-control-sm" type="email" name="email" placeholder="Your email" required maxlength="200" aria-label="Your email"></div>
          <div class="col-8"><input class="form-control form-control-sm" name="phone" placeholder="Phone / WhatsApp (optional)" maxlength="40" aria-label="Phone"></div>
          <div class="col-4"><button class="btn btn-sm btn-terra w-100" type="submit">Send</button></div>
        </form>
      </div>`;
    document.body.appendChild(panel);

    renderQuickMessage();
    document.getElementById('msgBtn').addEventListener('click', () => bootstrap.Modal.getOrCreateInstance('#quickMsg').show());

    const waBtn = document.getElementById('waBtn');
    const waMenu = document.getElementById('waMenu');
    // Like "click to chat": the message names the page the visitor is looking at.
    waMenu.querySelectorAll('[data-wa]').forEach((a) => {
      a.addEventListener('click', () => {
        const page = document.title.split('|')[0].trim();
        a.href = `https://wa.me/${a.dataset.wa}?text=${encodeURIComponent(`Hello Freeport Safaris! I'm interested in: ${page}\n${location.href}`)}`;
      });
    });
    waBtn.addEventListener('click', () => { const open = waMenu.classList.toggle('show'); waBtn.setAttribute('aria-expanded', open); });
    document.addEventListener('click', (e) => { if (!e.target.closest('#waMenu,#waBtn')) { waMenu.classList.remove('show'); waBtn.setAttribute('aria-expanded', 'false'); } });

    const aiBtn = document.getElementById('aiBtn');
    const body = document.getElementById('aiBody');
    const input = document.getElementById('aiInput');
    let history = [];
    try { history = JSON.parse(sessionStorage.getItem('fs-ai') || '[]'); } catch { history = []; }
    const save = () => { try { sessionStorage.setItem('fs-ai', JSON.stringify(history.slice(-30))); } catch { /* storage unavailable */ } };

    const addMsg = (role, text) => {
      const div = document.createElement('div');
      div.className = `ai-msg ${role === 'user' ? 'user' : 'bot'}`;
      div.innerHTML = linkify(text);
      body.appendChild(div);
      body.scrollTop = body.scrollHeight;
      return div;
    };
    const greet = () => {
      addMsg('assistant', `Hello! I'm Freeport AI 👋\nI can help you pick a safari, compare prices, and answer questions about gorilla permits, visas, weather and packing.\n\nPrefer a person? Call or WhatsApp ${COMPANY.phones[0].label} or ${COMPANY.phones[1].label}.`);
      const chips = document.createElement('div');
      chips.className = 'ai-chips';
      ['Gorilla trekking options', 'Best 4-day safari?', 'How do I book?', 'What should I pack?'].forEach((q) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = q;
        b.addEventListener('click', () => { chips.remove(); send(q); });
        chips.appendChild(b);
      });
      body.appendChild(chips);
    };
    const restore = () => { body.innerHTML = ''; greet(); history.forEach((m) => addMsg(m.role, m.content)); };

    async function send(text) {
      text = text.trim();
      if (!text) return;
      history.push({ role: 'user', content: text });
      addMsg('user', text);
      save();
      const typing = document.createElement('div');
      typing.className = 'ai-msg bot ai-typing';
      typing.innerHTML = '<span></span><span></span><span></span>';
      body.appendChild(typing);
      body.scrollTop = body.scrollHeight;
      try {
        const { reply } = await api('/api/assistant', { method: 'POST', body: { messages: history.slice(-16) } });
        typing.remove();
        history.push({ role: 'assistant', content: reply });
        addMsg('assistant', reply);
      } catch (e) {
        typing.remove();
        addMsg('assistant', `${e.message}\nYou can also reach us on WhatsApp: ${COMPANY.phones.map((p) => p.label).join(' / ')}`);
        history.pop();
      }
      save();
    }

    const toggle = (open) => {
      panel.classList.toggle('open', open);
      aiBtn.setAttribute('aria-expanded', open);
      if (open) { if (!body.children.length) restore(); setTimeout(() => input.focus(), 50); }
    };
    aiBtn.addEventListener('click', () => toggle(!panel.classList.contains('open')));
    document.getElementById('aiClose').addEventListener('click', () => toggle(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel.classList.contains('open')) toggle(false); });
    document.querySelectorAll('[data-open-ai]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); toggle(true); }));

    document.getElementById('aiForm').addEventListener('submit', (e) => { e.preventDefault(); const t = input.value; input.value = ''; send(t); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); document.getElementById('aiForm').requestSubmit(); } });

    const handoff = document.getElementById('aiHandoff');
    document.getElementById('aiEmail').addEventListener('click', (e) => { e.preventDefault(); handoff.classList.toggle('d-none'); });
    handoff.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!history.some((m) => m.role === 'user')) { toast('Ask Freeport AI a question first, or use the contact page.', 'error'); return; }
      const transcript = history.map((m) => `${m.role === 'user' ? 'Visitor' : 'Freeport AI'}: ${m.content}`).join('\n\n');
      const data = await submitForm(handoff, '/api/messages', { type: 'assistant', subject: 'Freeport AI chat - visitor needs help', body: transcript });
      if (data) { handoff.classList.add('d-none'); addMsg('assistant', 'Done! Our team has received this chat by email and will get back to you shortly. A copy is on its way to your inbox.'); }
    });
  }

  /* ---------- quick message (every page) ---------- */
  function renderQuickMessage() {
    const wrap = document.createElement('div');
    wrap.innerHTML = `<div class="modal fade" id="quickMsg" tabindex="-1" aria-labelledby="quickMsgTitle" aria-hidden="true"><div class="modal-dialog modal-dialog-centered"><div class="modal-content">
      <div class="modal-header"><h2 class="modal-title h5" id="quickMsgTitle"><i class="bi bi-envelope-paper-heart text-terra me-2"></i>Send us a message</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
      <div class="modal-body">
        <p class="small text-muted">Ask anything about tours, prices or dates. Our team replies by email, usually within a few hours.</p>
        <form id="quickMsgForm" class="row g-3" novalidate>
          <div class="hp-field" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"></div>
          <div class="col-sm-6"><label class="form-label" for="qmName">Your name *</label><input class="form-control" id="qmName" name="name" required maxlength="120" autocomplete="name"></div>
          <div class="col-sm-6"><label class="form-label" for="qmEmail">Email *</label><input class="form-control" type="email" id="qmEmail" name="email" required maxlength="200" autocomplete="email"></div>
          <div class="col-12"><label class="form-label" for="qmPhone">Phone / WhatsApp</label><input class="form-control" type="tel" id="qmPhone" name="phone" maxlength="40" autocomplete="tel"></div>
          <div class="col-12"><label class="form-label" for="qmBody">Message *</label><textarea class="form-control" id="qmBody" name="body" rows="4" required maxlength="5000"></textarea></div>
          <div class="col-12"><button class="btn btn-terra w-100" type="submit"><i class="bi bi-send me-1"></i>Send message</button></div>
        </form>
      </div></div></div></div>`;
    document.body.appendChild(wrap.firstElementChild);
    document.getElementById('quickMsgForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = await submitForm(e.target, '/api/messages', { subject: `Website message from ${e.target.name.value}` });
      if (data) { bootstrap.Modal.getInstance('#quickMsg').hide(); toast(data.message); }
    });
  }

  /* ---------- editable images & text from the dashboard ---------- */
  const sitePromise = api('/api/site').catch(() => null);
  async function applySite() {
    const data = await sitePromise;
    if (!data) return;
    const s = data.settings || {};
    if (s.logo) document.querySelectorAll('img.site-logo').forEach((img) => { img.src = s.logo; });
    document.querySelectorAll('[data-banner]').forEach((el) => {
      const url = s[`banner_${el.dataset.banner}`];
      if (url && !el.dataset.locked) el.style.backgroundImage = `url('${String(url).replace(/'/g, '%27')}')`;
    });
    document.querySelectorAll('[data-site-text]').forEach((el) => { const t = s[el.dataset.siteText]; if (t) el.textContent = t; });
    document.querySelectorAll('[data-site-img]').forEach((el) => { const u = s[el.dataset.siteImg]; if (u) el.src = u; });
  }

  /* ---------- language translation (Google Translate, loaded only when chosen) ---------- */
  function setupTranslate() {
    const sel = document.getElementById('langSel');
    if (!sel) return;
    const m = document.cookie.match(/googtrans=\/en\/([\w-]+)/);
    if (m) { sel.value = m[1]; loadTranslate(); }
    sel.addEventListener('change', () => {
      const lang = sel.value;
      const host = location.hostname;
      const set = (v, exp) => { document.cookie = `googtrans=${v};path=/;${exp}`; document.cookie = `googtrans=${v};path=/;domain=${host};${exp}`; };
      if (!lang) set('', 'expires=Thu, 01 Jan 1970 00:00:00 GMT'); else set(`/en/${lang}`, '');
      location.reload();
    });
  }
  function loadTranslate() {
    if (document.getElementById('gtScript')) return;
    const box = document.createElement('div');
    box.id = 'google_translate_element';
    box.hidden = true;
    document.body.appendChild(box);
    window.googleTranslateInit = () => new window.google.translate.TranslateElement({ pageLanguage: 'en', autoDisplay: false }, 'google_translate_element');
    const s = document.createElement('script');
    s.id = 'gtScript';
    s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateInit';
    document.body.appendChild(s);
  }

  /* ---------- boot ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    renderHeader();
    renderFooter();
    renderFloating();
    applySite();
    updateCompareBar();
    updateWish();
    setupTranslate();
    // Tour cards are added after the page loads; keep their heart and compare buttons in sync.
    let pending = false;
    new MutationObserver(() => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => { pending = false; updateWish(); updateCompareBar(); });
    }).observe(document.body, { childList: true, subtree: true });
  });

  window.FS = { ACTIVITIES, tourActivities, activityBadge, getWish, setWish, updateWish, ratingStars, sitePromise, COUNTRIES, STYLES, getCompare, setCompare, updateCompareBar, badgeClass, teamCard, initials, waNum, COMPANY, esc, money, fmtDate, qs, api, toast, submitForm, stars, tourCard, openBooking, getTours, today };
})();
