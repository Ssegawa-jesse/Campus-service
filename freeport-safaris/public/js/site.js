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

  function tourCard(t) {
    return `<div class="col-md-6 col-lg-4"><article class="card tour-card">
      <a class="card-img-wrap d-block" href="/tours.html?tour=${encodeURIComponent(t.slug)}">
        <img src="${esc(t.cover_image)}" alt="${esc(t.title)}" loading="lazy">
        <span class="badge badge-cat rounded-pill">${esc(t.category)}</span>
        <span class="badge badge-days rounded-pill"><i class="bi bi-clock me-1"></i>${t.duration_days} ${t.duration_days === 1 ? 'Day' : 'Days'}</span>
      </a>
      <div class="card-body d-flex flex-column p-4">
        <div class="meta mb-1"><i class="bi bi-geo-alt-fill text-terra me-1"></i>${esc(t.destination)}, ${esc(t.country)}</div>
        <h3 class="card-title h5"><a class="text-reset text-decoration-none" href="/tours.html?tour=${encodeURIComponent(t.slug)}">${esc(t.title)}</a></h3>
        <p class="text-muted small flex-grow-1">${esc(t.summary)}</p>
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-2">
          <div class="price text-nowrap">${money(t.price_usd)} <small>/ person</small></div>
          <div class="d-flex gap-2">
            <a href="/tours.html?tour=${encodeURIComponent(t.slug)}" class="btn btn-sm btn-outline-green text-nowrap">Details</a>
            <button class="btn btn-sm btn-terra text-nowrap" data-book="${esc(t.id)}">Book Now</button>
          </div>
        </div>
      </div></article></div>`;
  }

  /* ---------- header & footer ---------- */
  function renderHeader() {
    const el = document.getElementById('site-header');
    if (!el) return;
    const page = document.body.dataset.page;
    const link = (href, label, key) => `<li class="nav-item"><a class="nav-link ${page === key ? 'active' : ''}" href="${href}" ${page === key ? 'aria-current="page"' : ''}>${label}</a></li>`;
    el.innerHTML = `
      <div class="topbar py-2 d-none d-md-block"><div class="container d-flex justify-content-between">
        <div class="d-flex gap-4">
          <a href="tel:${COMPANY.phones[0].tel}"><i class="bi bi-telephone-fill me-1"></i>${COMPANY.phones[0].label}</a>
          <a href="tel:${COMPANY.phones[1].tel}"><i class="bi bi-telephone-fill me-1"></i>${COMPANY.phones[1].label}</a>
          <a href="mailto:${COMPANY.emails[0]}"><i class="bi bi-envelope-fill me-1"></i>${COMPANY.emails[0]}</a>
        </div>
        <div><i class="bi bi-geo-alt-fill me-1"></i>${COMPANY.location} &middot; Safaris in Uganda, Kenya, Tanzania &amp; Rwanda</div>
      </div></div>
      <nav class="navbar navbar-expand-lg site-nav sticky-top py-2"><div class="container">
        <a class="navbar-brand d-flex align-items-center gap-2" href="/">
          <img class="site-logo" src="/img/logo.webp" alt="Freeport Safaris logo" width="58" height="58">
          <span class="brand-text"><strong>Freeport Safaris</strong><small>East African Ltd</small></span>
        </a>
        <button class="navbar-toggler border-0" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav" aria-controls="mainNav" aria-expanded="false" aria-label="Toggle navigation"><span class="navbar-toggler-icon"></span></button>
        <div class="collapse navbar-collapse" id="mainNav">
          <ul class="navbar-nav ms-auto align-items-lg-center gap-lg-1">
            ${link('/', 'Home', 'home')}${link('/tours.html', 'Tours &amp; Packages', 'tours')}${link('/blog.html', 'Travel Blog', 'blog')}${link('/#reviews', 'Reviews', 'reviews')}${link('/contact.html', 'Contact', 'contact')}
            <li class="nav-item ms-lg-2 mt-2 mt-lg-0"><button class="btn btn-terra" data-book=""><i class="bi bi-calendar-check me-1"></i>Book a Safari</button></li>
          </ul>
        </div>
      </div></nav>`;
    // Pages that live under the sticky nav need the topbar out of the sticky flow.
    el.style.display = 'contents';
  }

  function renderFooter() {
    const el = document.getElementById('site-footer');
    if (!el) return;
    el.className = 'site-footer pt-5';
    el.innerHTML = `<div class="container">
      <div class="row g-4 pb-4">
        <div class="col-lg-4">
          <img src="/img/logo.webp" alt="Freeport Safaris logo" class="footer-logo site-logo mb-3" width="84" height="84">
          <h5>${COMPANY.name}</h5>
          <p class="small">Tailor-made gorilla treks, wildlife safaris and cultural adventures across East Africa, planned by a local team who love what they do.</p>
          <div class="social">
            ${COMPANY.phones.map((p) => `<a href="https://wa.me/${p.wa}" target="_blank" rel="noopener" aria-label="WhatsApp ${p.label}"><i class="bi bi-whatsapp"></i></a>`).join('')}
            <a href="mailto:${COMPANY.emails[0]}" aria-label="Email us"><i class="bi bi-envelope"></i></a>
          </div>
        </div>
        <div class="col-6 col-lg-2">
          <h5 class="h6">Explore</h5>
          <ul class="list-unstyled small lh-lg">
            <li><a href="/tours.html">Tours &amp; Packages</a></li><li><a href="/blog.html">Daily Travel Blog</a></li>
            <li><a href="/#gallery">Photo Gallery</a></li><li><a href="/#reviews">Client Reviews</a></li><li><a href="/contact.html">Custom Trip Request</a></li>
            <li><a href="/operators.html">Become a Partner Operator</a></li>
          </ul>
        </div>
        <div class="col-6 col-lg-2">
          <h5 class="h6">Destinations</h5>
          <ul class="list-unstyled small lh-lg">
            <li><a href="/tours.html?country=Uganda">Uganda</a></li><li><a href="/tours.html?country=Kenya">Kenya</a></li>
            <li><a href="/tours.html?country=Tanzania">Tanzania</a></li><li><a href="/tours.html?category=Primates">Gorilla &amp; Chimp Treks</a></li>
          </ul>
        </div>
        <div class="col-lg-4">
          <h5 class="h6">Talk to us</h5>
          <ul class="list-unstyled small lh-lg">
            <li><i class="bi bi-person-badge me-2 text-warning"></i>CEO: ${COMPANY.ceo}</li>
            <li><i class="bi bi-person-gear me-2 text-warning"></i>Manager: ${COMPANY.manager}</li>
            ${COMPANY.phones.map((p) => `<li><i class="bi bi-telephone me-2 text-warning"></i><a href="tel:${p.tel}">${p.label}</a> &middot; <a href="https://wa.me/${p.wa}" target="_blank" rel="noopener">WhatsApp</a></li>`).join('')}
            ${COMPANY.emails.map((e) => `<li><i class="bi bi-envelope me-2 text-warning"></i><a href="mailto:${e}">${e}</a></li>`).join('')}
            <li><i class="bi bi-geo-alt me-2 text-warning"></i>${COMPANY.location}</li>
          </ul>
        </div>
      </div>
      <div class="bottom py-3 d-flex flex-column flex-md-row justify-content-between gap-2">
        <span>&copy; ${new Date().getFullYear()} ${COMPANY.name}. All rights reserved.</span>
        <span><a href="/operators.html">Partner operators</a> &middot; <a href="/admin/login">Staff &amp; operator login</a></span>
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
        ${COMPANY.phones.map((p) => `<a role="menuitem" href="https://wa.me/${p.wa}?text=${encodeURIComponent('Hello Freeport Safaris! I would like to plan a safari.')}" target="_blank" rel="noopener"><i class="bi bi-whatsapp fs-4 text-success"></i><span><strong>${p.label}</strong><br><small class="text-muted">Usually replies within minutes</small></span></a>`).join('')}
      </div>
      <button class="float-btn msg" id="msgBtn" aria-label="Send us a message" title="Send us a message"><i class="bi bi-envelope-paper-heart"></i></button>
      <button class="float-btn wa" id="waBtn" aria-label="Chat on WhatsApp" aria-expanded="false" aria-controls="waMenu"><i class="bi bi-whatsapp"></i></button>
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
  }

  /* ---------- boot ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    renderHeader();
    renderFooter();
    renderFloating();
    applySite();
  });

  window.FS = { sitePromise, COMPANY, esc, money, fmtDate, qs, api, toast, submitForm, stars, tourCard, openBooking, getTours, today };
})();
