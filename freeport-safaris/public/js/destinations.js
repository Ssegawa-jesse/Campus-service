/* Destinations page: country cards and details with live tour counts */
(() => {
  const { esc, api } = window.FS;
  const D = window.FS_DESTINATIONS;
  Promise.all([FS.sitePromise, api('/api/tours').catch(() => [])]).then(([site, tours]) => {
    const s = site?.settings || {};
    const count = (name) => tours.filter((t) => t.country === name).length;
    document.getElementById('destGrid').innerHTML = D.map((d) => `<div class="col-sm-6 col-lg-4"><a class="dest-card" href="#${d.key}">
      <img src="${esc(s[`dest_${d.key}`] || '/img/scenes/savanna.svg')}" alt="${esc(d.name)}" loading="lazy">
      <div class="dest-info"><div class="tagline">${esc(d.tagline)}</div><h3>${esc(d.name)}</h3><small>${count(d.name)} tour${count(d.name) === 1 ? '' : 's'}</small></div></a></div>`).join('');
    document.getElementById('destDetails').innerHTML = D.map((d, i) => `<article id="${d.key}" class="feature-box p-4 p-lg-5" style="scroll-margin-top:110px">
      <div class="row g-4 align-items-start">
        <div class="col-lg-5 ${i % 2 ? 'order-lg-2' : ''}"><img src="${esc(s[`dest_${d.key}`] || '/img/scenes/savanna.svg')}" alt="${esc(d.name)}" class="w-100 rounded-4" style="aspect-ratio:4/3;object-fit:cover" loading="lazy"></div>
        <div class="col-lg-7">
          <p class="eyebrow mb-1">${esc(d.tagline)}</p><h2 class="section-title">${esc(d.name)}</h2>
          <p>${esc(d.intro)}</p>
          <div class="row g-3">
            <div class="col-md-6"><h3 class="h6 fw-bold">Top places</h3><ul class="check-list small">${d.places.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>
            <div class="col-md-6"><h3 class="h6 fw-bold">Things to do</h3><ul class="check-list small">${d.activities.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>
          </div>
          <p class="small mt-2"><i class="bi bi-sun text-terra me-1"></i><strong>Best time to visit:</strong> ${esc(d.best)}</p>
          <div class="d-flex flex-wrap gap-2">
            ${count(d.name) ? `<a href="/tours.html?country=${encodeURIComponent(d.name)}" class="btn btn-terra">View ${count(d.name)} ${esc(d.name)} tour${count(d.name) === 1 ? '' : 's'}</a>` : ''}
            <a href="/quote.html?destination=${encodeURIComponent(d.name)}" class="btn btn-outline-green">Plan a ${esc(d.name)} trip</a>
          </div>
        </div>
      </div></article>`).join('');
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  });
})();
