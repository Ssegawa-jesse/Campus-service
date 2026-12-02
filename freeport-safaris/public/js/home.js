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
    const slides = data.settings?.hero_images || [];
    if (slides.length) {
      document.getElementById('heroSlides').innerHTML = slides.map((src, i) => `<div class="carousel-item ${i ? '' : 'active'}"><img src="${esc(src)}" alt=""></div>`).join('');
      const el = document.getElementById('heroCarousel');
      bootstrap.Carousel.getInstance(el)?.dispose();
      if (slides.length > 1) new bootstrap.Carousel(el, { interval: 6000, ride: 'carousel' });
    }
    document.getElementById('teamGrid').innerHTML = (data.team || []).map((m) => `<div class="col-md-6 col-lg-4"><div class="team-card">
      <div class="avatar">${m.photo ? `<img src="${esc(m.photo)}" alt="${esc(m.name)}">` : esc(initials(m.name))}</div>
      <h3 class="h5 mb-1">${esc(m.name)}</h3>${m.title ? `<div class="role mb-3">${esc(m.title)}</div>` : ''}
      ${m.bio ? `<p class="small text-muted">${esc(m.bio)}</p>` : ''}
      <a href="mailto:${esc(m.email)}" class="d-block small"><i class="bi bi-envelope me-1"></i>${esc(m.email)}</a>
      ${m.phone ? `<a href="https://wa.me/${waNum(m.phone)}" target="_blank" rel="noopener" class="d-block small"><i class="bi bi-whatsapp me-1"></i>${esc(m.phone)}</a>` : ''}
    </div></div>`).join('');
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

  loadSiteSections();
  loadTours();
  loadGallery();
  loadReviews();
})();
