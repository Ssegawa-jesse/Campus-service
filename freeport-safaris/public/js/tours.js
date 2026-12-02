/* Tours page: filterable list (?country, ?category, ?q) and detail view (?tour=slug) */
(() => {
  const { api, esc, money, qs, tourCard, openBooking } = window.FS;
  const slug = qs('tour');

  async function renderList() {
    const form = document.getElementById('filterForm');
    const grid = document.getElementById('tourGrid');
    const count = document.getElementById('resultCount');
    const priceOut = document.getElementById('priceOut');
    ['q', 'country', 'category', 'duration'].forEach((k) => { if (qs(k)) form.elements[k].value = qs(k); });

    let tours = [];
    try { tours = await api('/api/tours'); } catch (e) { count.textContent = e.message; return; }

    const apply = () => {
      const f = Object.fromEntries(new FormData(form).entries());
      const max = Number(f.maxPrice);
      priceOut.textContent = max >= 5000 ? 'Any' : money(max);
      const needle = (f.q || '').toLowerCase().trim();
      const [lo, hi] = (f.duration || '0-999').split('-').map(Number);
      let list = tours.filter((t) =>
        (!f.country || t.country === f.country) &&
        (!f.category || t.category === f.category) &&
        (max >= 5000 || t.price_usd <= max) &&
        t.duration_days >= lo && t.duration_days <= hi &&
        (!needle || `${t.title} ${t.destination} ${t.country} ${t.category} ${t.summary}`.toLowerCase().includes(needle)));
      const sort = document.getElementById('sortBy').value;
      const key = sort.replace('-', '') === 'price' ? 'price_usd' : 'duration_days';
      list = list.sort((a, b) => (a[key] - b[key]) * (sort.startsWith('-') ? -1 : 1));
      count.textContent = `${list.length} tour${list.length === 1 ? '' : 's'} found`;
      grid.innerHTML = list.map(tourCard).join('') ||
        '<div class="col-12"><div class="empty-state bg-white rounded-4"><i class="bi bi-binoculars"></i><p class="mt-2">No tours match these filters.</p><a href="/contact.html" class="btn btn-terra">Ask for a custom trip</a></div></div>';
    };
    form.addEventListener('input', apply);
    form.addEventListener('reset', () => setTimeout(apply));
    form.addEventListener('submit', (e) => e.preventDefault());
    document.getElementById('sortBy').addEventListener('change', apply);
    apply();
  }

  async function renderDetail() {
    document.getElementById('listView').classList.add('d-none');
    const view = document.getElementById('detailView');
    view.classList.remove('d-none');
    let t;
    try { t = await api(`/api/tours/${encodeURIComponent(slug)}`); } catch (e) {
      view.innerHTML = `<div class="container"><div class="empty-state"><i class="bi bi-signpost-split"></i><p>${esc(e.message)}</p><a class="btn btn-terra" href="/tours.html">See all tours</a></div></div>`;
      return;
    }
    document.title = `${t.title} | Freeport Safaris`;
    document.getElementById('pageTitle').textContent = t.title;
    document.getElementById('pageLead').innerHTML = `<i class="bi bi-geo-alt-fill me-1"></i>${esc(t.destination)}, ${esc(t.country)} · ${t.duration_days} day${t.duration_days === 1 ? '' : 's'}`;
    document.getElementById('crumb').innerHTML = '<a href="/tours.html">Tours</a>';
    document.getElementById('crumb').insertAdjacentHTML('afterend', `<li class="breadcrumb-item active" aria-current="page">${esc(t.title)}</li>`);
    document.querySelector('.page-hero').dataset.locked = '1';
    document.querySelector('.page-hero').style.backgroundImage = `url('${t.cover_image.replace(/'/g, '%27')}')`;

    const list = (items, cls = '') => `<ul class="check-list ${cls}">${(items || []).map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
    const gallery = [...new Set([t.cover_image, ...(t.gallery || [])])];
    view.innerHTML = `<div class="container"><div class="row g-5">
      <div class="col-lg-8">
        <img src="${esc(t.cover_image)}" alt="${esc(t.title)}" class="w-100 rounded-4 mb-4 shadow-sm" style="aspect-ratio:16/9;object-fit:cover">
        <ul class="nav nav-pills mb-4 gap-2" role="tablist">
          <li class="nav-item" role="presentation"><button class="nav-link active" data-bs-toggle="pill" data-bs-target="#tOverview" type="button" role="tab">Overview</button></li>
          <li class="nav-item" role="presentation"><button class="nav-link" data-bs-toggle="pill" data-bs-target="#tItin" type="button" role="tab">Itinerary</button></li>
          <li class="nav-item" role="presentation"><button class="nav-link" data-bs-toggle="pill" data-bs-target="#tInc" type="button" role="tab">Includes</button></li>
          <li class="nav-item" role="presentation"><button class="nav-link" data-bs-toggle="pill" data-bs-target="#tGal" type="button" role="tab">Gallery</button></li>
        </ul>
        <div class="tab-content">
          <div class="tab-pane fade show active" id="tOverview" role="tabpanel">
            <p class="lead">${esc(t.summary)}</p>
            ${(t.description || '').split(/\n\s*\n/).map((p) => `<p>${esc(p)}</p>`).join('')}
            ${t.highlights?.length ? `<h2 class="h4 mt-4">Highlights</h2>${list(t.highlights)}` : ''}
          </div>
          <div class="tab-pane fade" id="tItin" role="tabpanel">
            <div class="accordion itinerary" id="itin">${(t.itinerary || []).map((d, i) => `
              <div class="accordion-item"><h3 class="accordion-header"><button class="accordion-button ${i ? 'collapsed' : ''}" type="button" data-bs-toggle="collapse" data-bs-target="#d${i}" aria-expanded="${!i}">
                <span class="badge bg-success me-2">Day ${d.day}</span>${esc(d.title)}</button></h3>
                <div id="d${i}" class="accordion-collapse collapse ${i ? '' : 'show'}" data-bs-parent="#itin"><div class="accordion-body">${esc(d.details)}</div></div></div>`).join('')}
            </div>
          </div>
          <div class="tab-pane fade" id="tInc" role="tabpanel"><div class="row g-4">
            <div class="col-md-6"><h2 class="h5">Included</h2>${list(t.includes)}</div>
            <div class="col-md-6"><h2 class="h5">Not included</h2>${list(t.excludes, 'x-list')}</div>
          </div></div>
          <div class="tab-pane fade" id="tGal" role="tabpanel"><div class="row g-3">${gallery.map((g) => `<div class="col-6 col-md-4"><a href="${esc(g)}" target="_blank" rel="noopener"><img src="${esc(g)}" alt="${esc(t.title)} photo" class="w-100 rounded-3" style="aspect-ratio:4/3;object-fit:cover" loading="lazy"></a></div>`).join('')}</div></div>
        </div>
      </div>
      <div class="col-lg-4">
        <div class="filter-card">
          <div class="text-muted small">From</div>
          <div class="display-6 fw-bold text-terra mb-1">${money(t.price_usd)}</div>
          <div class="text-muted small mb-3">per person · ${t.duration_days} day${t.duration_days === 1 ? '' : 's'} · ${esc(t.category)}</div>
          <button class="btn btn-terra btn-lg w-100 mb-2" id="bookThis"><i class="bi bi-calendar-check me-1"></i>Book Now</button>
          <a class="btn btn-success w-100 mb-3" target="_blank" rel="noopener" href="https://wa.me/256784857562?text=${encodeURIComponent(`Hello Freeport Safaris, I'm interested in the ${t.title}.`)}"><i class="bi bi-whatsapp me-1"></i>Ask on WhatsApp</a>
          <ul class="list-unstyled small mb-0 lh-lg">
            <li><i class="bi bi-check2-circle text-success me-2"></i>Free cancellation of requests</li>
            <li><i class="bi bi-check2-circle text-success me-2"></i>Private tour, flexible dates</li>
            <li><i class="bi bi-check2-circle text-success me-2"></i>Reply within 24 hours</li>
          </ul>
        </div>
      </div></div></div>`;
    document.getElementById('bookThis').addEventListener('click', () => openBooking(t.id, { date: qs('date'), guests: qs('guests') }));
  }

  if (slug) renderDetail(); else renderList();
})();
