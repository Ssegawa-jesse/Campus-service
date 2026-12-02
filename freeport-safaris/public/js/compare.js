/* Compare up to four tours side by side (selection saved in this browser). */
(() => {
  const { api, esc, money, getCompare, setCompare } = window.FS;
  const box = document.getElementById('compareBox');
  async function render() {
    const ids = getCompare();
    const all = await api('/api/tours').catch(() => []);
    const tours = ids.map((id) => all.find((t) => t.id === id)).filter(Boolean);
    if (!tours.length) {
      box.innerHTML = `<div class="empty-state bg-white rounded-4"><i class="bi bi-layout-three-columns"></i><h2 class="h4 mt-3">No trips selected yet</h2><p>Press the <i class="bi bi-layout-three-columns"></i> button on any tour to add it here. You can compare up to four.</p><a class="btn btn-terra" href="/tours.html">Browse tours</a></div>`;
      return;
    }
    // Full details (itinerary, includes) come from each tour's own page data.
    const full = await Promise.all(tours.map((t) => api(`/api/tours/${encodeURIComponent(t.slug)}`).catch(() => t)));
    const row = (label, fn) => `<tr><th scope="row" class="text-muted small">${label}</th>${full.map((t) => `<td>${fn(t)}</td>`).join('')}</tr>`;
    const list = (a) => (a || []).length ? `<ul class="check-list small mb-0">${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<span class="text-muted">-</span>';
    box.innerHTML = `<div class="feature-box p-3"><div class="table-responsive"><table class="table compare-table align-top mb-0">
      <thead><tr><th style="min-width:140px"></th>${full.map((t) => `<th><img src="${esc(t.cover_image)}" alt=""><a class="d-block mt-2 h6 text-decoration-none" href="/tours.html?tour=${encodeURIComponent(t.slug)}">${esc(t.title)}</a>
        <button class="btn btn-sm btn-link text-danger p-0" data-remove="${esc(t.id)}"><i class="bi bi-x-circle me-1"></i>Remove</button></th>`).join('')}</tr></thead>
      <tbody>
        ${row('Price', (t) => `<strong class="text-terra fs-5">${money(t.price_usd)}</strong><br><small class="text-muted">per person</small>`)}
        ${row('Duration', (t) => `${t.duration_days} day${t.duration_days === 1 ? '' : 's'}`)}
        ${row('Country', (t) => esc(t.country))}
        ${row('Destination', (t) => esc(t.destination))}
        ${row('Safari type', (t) => esc(t.style || t.category))}
        ${row('Group size', (t) => esc(t.group_size || '-'))}
        ${row('Transport', (t) => esc(t.transport || '-'))}
        ${row('Highlights', (t) => list(t.highlights))}
        ${row('Included', (t) => list(t.includes))}
        ${row('', (t) => `<div class="d-grid gap-2"><button class="btn btn-terra btn-sm" data-book="${esc(t.id)}">Book Now</button><a class="btn btn-outline-green btn-sm" href="/tours.html?tour=${encodeURIComponent(t.slug)}">View details</a></div>`)}
      </tbody></table></div></div>
      <div class="text-center mt-3"><button class="btn btn-sm btn-outline-secondary" id="clearCompare">Clear all</button> <a class="btn btn-sm btn-outline-green" href="/tours.html">Add more tours</a></div>`;
  }
  box.addEventListener('click', (e) => {
    const r = e.target.closest('[data-remove]');
    if (r) { setCompare(getCompare().filter((id) => id !== r.dataset.remove)); render(); }
    if (e.target.closest('#clearCompare')) { setCompare([]); render(); }
  });
  render();
})();
