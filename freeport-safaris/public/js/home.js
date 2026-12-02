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

  loadTours();
  loadGallery();
  loadReviews();
})();
