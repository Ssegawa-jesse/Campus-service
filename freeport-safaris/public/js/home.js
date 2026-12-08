/* Home page: featured tours, gallery with lightbox, reviews */
(() => {
  const { api, esc, tourCard, stars, fmtDate, submitForm, toast, today } = window.FS;

  document.getElementById('sDate').min = today();

  async function loadTours() {
    const box = document.getElementById('featuredTours');
    try {
      let tours = await api('/api/tours?featured=true');
      if (!tours.length) tours = (await api('/api/tours')).slice(0, 6);
      box.innerHTML = tours.slice(0, 6).map(tourCard).join('') || '<div class="empty-state"><i class="bi bi-map"></i><p>New tours are coming soon.</p></div>';
      const sel = document.getElementById('rvTour');
      (await FS.getTours()).forEach((t) => sel.insertAdjacentHTML('beforeend', `<option value="${esc(t.id)}">${esc(t.title)}</option>`));
    } catch (e) {
      box.innerHTML = `<div class="empty-state"><i class="bi bi-wifi-off"></i><p>${esc(e.message)}</p></div>`;
    }
  }

  let photos = [];
  let current = 0;
  function showPhoto(i) {
    current = (i + photos.length) % photos.length;
    const p = photos[current];
    document.getElementById('lightboxImg').src = p.src;
    document.getElementById('lightboxImg').alt = p.caption;
    document.getElementById('lightboxCaption').textContent = p.caption;
    document.getElementById('lightboxLink').href = p.link;
  }
  async function loadGallery() {
    const grid = document.getElementById('galleryGrid');
    try {
      photos = await api('/api/gallery?limit=12');
      grid.innerHTML = photos.map((p, i) => `<a href="${esc(p.src)}" data-idx="${i}"><img src="${esc(p.src)}" alt="${esc(p.caption)}" loading="lazy"><span>${esc(p.caption)}</span></a>`).join('');
      grid.addEventListener('click', (e) => {
        const a = e.target.closest('a[data-idx]');
        if (!a) return;
        e.preventDefault();
        showPhoto(Number(a.dataset.idx));
        bootstrap.Modal.getOrCreateInstance('#lightbox').show();
      });
      document.getElementById('lbPrev').onclick = () => showPhoto(current - 1);
      document.getElementById('lbNext').onclick = () => showPhoto(current + 1);
      document.getElementById('lightbox').addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') showPhoto(current - 1);
        if (e.key === 'ArrowRight') showPhoto(current + 1);
      });
    } catch { grid.innerHTML = ''; }
  }

  async function loadReviews() {
    const list = document.getElementById('reviewList');
    const summary = document.getElementById('reviewSummary');
    try {
      const data = await api('/api/reviews');
      if (!data.count) {
        summary.textContent = 'Be the first to share your Freeport Safaris experience. Your review helps other travellers plan their trip.';
        list.innerHTML = '';
        return;
      }
      summary.innerHTML = `<span class="stars fs-5">${stars(Math.round(data.average))}</span> <strong>${data.average} / 5</strong> from ${data.count} review${data.count === 1 ? '' : 's'}`;
      list.innerHTML = data.reviews.slice(0, 6).map((r) => `<div class="col-md-6"><div class="review-card">
        <div class="stars mb-2" aria-label="${r.rating} out of 5 stars">${stars(r.rating)}</div>
        ${r.title ? `<h3 class="h6 fw-bold">${esc(r.title)}</h3>` : ''}
        <p class="text-muted small mb-3">“${esc(r.body)}”</p>
        <div class="small"><strong>${esc(r.name)}</strong>${r.country ? ` · ${esc(r.country)}` : ''}<br><span class="text-muted">${fmtDate(r.created_at)}</span></div>
      </div></div>`).join('');
    } catch (e) { summary.textContent = e.message; }
  }

  document.getElementById('reviewForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = await submitForm(e.target, '/api/reviews');
    if (data) toast(data.message || 'Thank you for your review!');
  });

  // Hero slides, team and partner operators come from the admin dashboard.
  const initials = (n) => String(n).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  const waNum = (p) => String(p || '').replace(/[^\d]/g, '').replace(/^0/, '256');
  async function loadSiteSections() {
    const data = await FS.sitePromise;
    if (!data) return;
    const st = data.settings || {};
    // Background video (editable in the dashboard). Skipped for visitors who prefer less motion or save data.
    const video = document.getElementById('heroVideo');
    const lowData = navigator.connection?.saveData || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (st.hero_video_on && st.hero_video && !lowData) {
      video.poster = st.hero_video_poster || '';
      video.src = st.hero_video;
      video.hidden = false;
      video.play().catch(() => {});
      document.getElementById('heroCarousel').classList.add('d-none');
      const btn = document.getElementById('heroVideoToggle');
      btn.hidden = false;
      btn.addEventListener('click', () => {
        if (video.paused) { video.play(); btn.innerHTML = '<i class="bi bi-pause-fill"></i>'; btn.setAttribute('aria-label', 'Pause background video'); }
        else { video.pause(); btn.innerHTML = '<i class="bi bi-play-fill"></i>'; btn.setAttribute('aria-label', 'Play background video'); }
      });
      video.addEventListener('error', () => { video.hidden = true; btn.hidden = true; document.getElementById('heroCarousel').classList.remove('d-none'); });
    }
    const slides = st.hero_images || [];
    if (slides.length && video.hidden) {
      document.getElementById('heroSlides').innerHTML = slides.map((src, i) => `<div class="carousel-item ${i ? '' : 'active'}"><img src="${esc(src)}" alt=""></div>`).join('');
      const el = document.getElementById('heroCarousel');
      bootstrap.Carousel.getInstance(el)?.dispose();
      if (slides.length > 1) new bootstrap.Carousel(el, { interval: 6000, ride: 'carousel' });
    }
    document.getElementById('teamGrid').innerHTML = (data.team || []).map(FS.teamCard).join('');
    document.getElementById('team').classList.toggle('d-none', !(data.team || []).length);
    const partners = data.partners || [];
    document.getElementById('partners').classList.toggle('d-none', !partners.length);
    document.getElementById('partnerGrid').innerHTML = partners.map((p) => `<div class="col-md-6 col-lg-4"><div class="partner-card">
      <div class="logo">${p.photo ? `<img src="${esc(p.photo)}" alt="${esc(p.company || p.name)}">` : esc(initials(p.company || p.name))}</div>
      <div><h3 class="h6 fw-bold mb-1">${esc(p.company || p.name)}</h3>
        ${p.bio ? `<p class="small text-muted mb-2">${esc(p.bio)}</p>` : ''}
        <div class="small">${esc(p.name)}${p.phone ? ` · <a href="https://wa.me/${waNum(p.phone)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${/^https?:\/\//.test(p.website) ? ` · <a href="${esc(p.website)}" target="_blank" rel="noopener nofollow">Website</a>` : ''}</div></div>
    </div></div>`).join('');
  }

  // Safaris by type, popular destinations and deals.
  const TYPE_ICONS = { Luxury: 'bi-gem', Midrange: 'bi-house-heart', Budget: 'bi-piggy-bank', Family: 'bi-people', Honeymoon: 'bi-heart', 'Fly-in': 'bi-airplane', Birding: 'bi-feather' };
  document.getElementById('typeChips').innerHTML = FS.STYLES.map((t) => `<div class="col"><a class="type-chip" href="/tours.html?style=${t}"><i class="bi ${TYPE_ICONS[t] || 'bi-compass'}"></i>${t}</a></div>`).join('');
  document.getElementById('homeActs').innerHTML = FS.ACTIVITIES.slice(0, 11).map((x) => FS.activityBadge(x).replace('/activities.html#', '/tours.html?activity=')).join('');

  async function loadDestinationsAndDeals() {
    const [site, tours] = await Promise.all([FS.sitePromise, api('/api/tours').catch(() => [])]);
    const s = site?.settings || {};
    document.getElementById('destGrid').innerHTML = (window.FS_DESTINATIONS || []).map((d) => {
      const n = tours.filter((t) => t.country === d.name).length;
      return `<div class="col-sm-6 col-lg-4"><a class="dest-card" href="${n ? `/tours.html?country=${encodeURIComponent(d.name)}` : `/destinations.html#${d.key}`}">
        <img src="${esc(s[`dest_${d.key}`] || '/img/scenes/savanna.svg')}" alt="${esc(d.name)}" loading="lazy">
        <div class="dest-info"><div class="tagline">${esc(d.tagline)}</div><h3>${esc(d.name)}</h3><small>${n ? `${n} tour${n === 1 ? '' : 's'} · View tours` : 'Plan a trip'} <i class="bi bi-arrow-right"></i></small></div></a></div>`;
    }).join('');
    const deals = tours.filter((t) => (t.badge || '').toLowerCase() === 'deal of the day').slice(0, 2);
    document.getElementById('deals').classList.toggle('d-none', !deals.length);
    document.getElementById('dealGrid').innerHTML = deals.map((t) => `<div class="col-lg-6"><article class="deal-card row g-0">
      <div class="col-sm-5"><img src="${esc(t.cover_image)}" alt="${esc(t.title)}" loading="lazy"></div>
      <div class="col-sm-7 p-4 d-flex flex-column"><span class="badge bg-warning text-dark align-self-start mb-2">Deal of the day</span>
        <h3 class="h5"><a class="text-reset text-decoration-none" href="/tours.html?tour=${encodeURIComponent(t.slug)}">${esc(t.title)}</a></h3>
        <div class="price fs-4 fw-bold text-terra">${FS.money(t.price_usd)}</div>
        <p class="small text-muted flex-grow-1">${esc(s.deal_note || '')}</p>
        <div class="d-flex gap-2"><a class="btn btn-sm btn-outline-green" href="/tours.html?tour=${encodeURIComponent(t.slug)}">Read more</a><button class="btn btn-sm btn-terra" data-book="${esc(t.id)}">Book Now</button></div>
      </div></article></div>`).join('');
  }

  loadSiteSections();
  loadDestinationsAndDeals();
  loadTours();
  loadGallery();
  loadReviews();
})();
