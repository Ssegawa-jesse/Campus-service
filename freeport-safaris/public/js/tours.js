/* Tours page: filterable list (?country, ?category, ?q) and detail view (?tour=slug) */
(() => {
  const { api, esc, money, qs, tourCard, openBooking } = window.FS;
  const slug = qs('tour');

  async function renderList() {
    const form = document.getElementById('filterForm');
    const grid = document.getElementById('tourGrid');
    const count = document.getElementById('resultCount');
    const priceOut = document.getElementById('priceOut');
    ['q', 'country', 'category', 'duration', 'style'].forEach((k) => { if (qs(k)) form.elements[k].value = qs(k); });
    let activity = qs('activity') || '';
    const actBar = document.getElementById('activityBar');
    const renderActs = () => {
      actBar.innerHTML = `<button type="button" class="act-badge act-sm ${activity ? '' : 'active'}" data-act="" style="--act:#1B4332">All activities</button>${FS.ACTIVITIES.map((a) => `<button type="button" class="act-badge act-sm ${activity === a.key ? 'active' : ''}" data-act="${a.key}" style="--act:${a.color}" aria-pressed="${activity === a.key}"><span aria-hidden="true">${a.icon}</span> ${esc(a.label)}</button>`).join('')}`;
    };
    renderActs();
    actBar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      activity = b.dataset.act;
      renderActs();
      apply();
    });
    const actName = FS.ACTIVITIES.find((a) => a.key === activity)?.label;
    if (actName) document.getElementById('pageTitle').textContent = `${actName} tours`;
    if (qs('badge')) form.elements.badge.checked = true;
    if (qs('country')) document.getElementById('pageTitle').textContent = `${qs('country')} Safaris & Tours`;
    if (qs('style')) document.getElementById('pageTitle').textContent = `${qs('style')} Safaris`;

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
        (!f.style || t.style === f.style) &&
        (!activity || FS.tourActivities(t).some((a) => a.key === activity)) &&
        (!f.badge || (t.badge || '').toLowerCase() === f.badge.toLowerCase()) &&
        (max >= 5000 || t.price_usd <= max) &&
        t.duration_days >= lo && t.duration_days <= hi &&
        (!needle || `${t.title} ${t.destination} ${t.country} ${t.category} ${t.style || ''} ${t.summary}`.toLowerCase().includes(needle)));
      const sort = document.getElementById('sortBy').value;
      const key = sort.replace('-', '') === 'price' ? 'price_usd' : 'duration_days';
      list = list.sort((a, b) => (a[key] - b[key]) * (sort.startsWith('-') ? -1 : 1));
      count.textContent = `${list.length} tour${list.length === 1 ? '' : 's'} found`;
      setTimeout(FS.updateCompareBar);
      grid.innerHTML = list.map(tourCard).join('') ||
        '<div class="col-12"><div class="empty-state bg-white rounded-4"><i class="bi bi-binoculars"></i><p class="mt-2">No tours match these filters.</p><a href="/contact.html" class="btn btn-terra">Ask for a custom trip</a></div></div>';
    };
    form.addEventListener('input', apply);
    form.addEventListener('reset', () => { activity = ''; renderActs(); setTimeout(apply); });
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
    const site = (await FS.sitePromise)?.settings || {};
    document.title = `${t.title} | Freeport Safaris`;
    document.querySelector('meta[name=description]')?.setAttribute('content', t.summary);
    document.getElementById('pageTitle').textContent = t.title;
    document.getElementById('pageLead').innerHTML = `<i class="bi bi-geo-alt-fill me-1"></i>${esc(t.destination)}, ${esc(t.country)} · ${t.duration_days} day${t.duration_days === 1 ? '' : 's'}${t.rating ? ` · <span class="stars">${'★'.repeat(Math.round(t.rating))}</span> ${t.rating}/5` : ''}`;
    document.getElementById('crumb').innerHTML = `<a href="/tours.html?country=${encodeURIComponent(t.country)}">${esc(t.country)}</a>`;
    document.getElementById('crumb').insertAdjacentHTML('afterend', `<li class="breadcrumb-item active" aria-current="page">${esc(t.title)}</li>`);
    const hero = document.querySelector('.page-hero');
    hero.dataset.locked = '1';
    hero.style.backgroundImage = `url('${t.cover_image.replace(/'/g, '%27')}')`;

    const list = (items, cls = '') => `<ul class="check-list ${cls}">${(items || []).map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
    const gallery = [...new Set([t.cover_image, ...(t.gallery || []), ...(t.itinerary || []).map((d) => d.image).filter(Boolean)])];
    const days = t.itinerary || [];
    const specs = [['Duration', `${t.duration_days} day${t.duration_days === 1 ? '' : 's'}`], ['Destination', `${t.destination}, ${t.country}`], ['Safari type', t.style], ['Experience', t.category], ['Group size', t.group_size], ['Transport', t.transport], ['Price', `From ${money(t.price_usd)} per person`]].filter(([, v]) => v);
    const reviews = t.reviews || [];
    const questions = t.questions || [];
    const total = reviews.length || 1;
    const tab = (id, label, active) => `<li class="nav-item" role="presentation"><button class="nav-link ${active ? 'active' : ''}" data-bs-toggle="pill" data-bs-target="#${id}" type="button" role="tab" aria-controls="${id}" aria-selected="${!!active}">${label}</button></li>`;

    const dayCard = (d) => `<article class="day-card mb-4" id="day${d.day}">
      <div class="row g-0">
        ${d.image ? `<div class="col-md-5"><img class="day-img" src="${esc(d.image)}" alt="${esc(d.destination || d.title)}" loading="lazy"></div>` : ''}
        <div class="${d.image ? 'col-md-7' : 'col-12'} p-4">
          <span class="day-num">Day ${d.day}</span>
          <h3 class="h5 mt-2 mb-1">${esc(d.title)}</h3>
          ${d.destination ? `<div class="small text-terra fw-bold mb-2"><i class="bi bi-geo-alt-fill me-1"></i>Main destination: ${esc(d.destination)}</div>` : ''}
          ${d.details ? `<p class="small mb-2">${esc(d.details)}</p>` : ''}
          ${(d.activities || []).length ? `<div class="small fw-bold mt-2 mb-1">Activities today</div><ul class="check-list small mb-0">${d.activities.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
          ${d.accommodation || d.meals ? `<div class="meta-row">${d.accommodation ? `<span><i class="bi bi-house-door text-terra me-1"></i><strong>Accommodation:</strong> ${esc(d.accommodation)}</span>` : ''}${d.meals ? `<span><i class="bi bi-cup-hot text-terra me-1"></i><strong>Meals:</strong> ${esc(d.meals)}</span>` : ''}</div>` : ''}
        </div>
      </div></article>`;

    view.innerHTML = `<div class="container"><div class="row g-5">
      <div class="col-lg-8">
        <div class="tour-tabs"><ul class="nav nav-pills gap-1 flex-nowrap overflow-auto pb-1" role="tablist">
          ${tab('tDesc', 'Description', true)}${tab('tInfo', 'Additional information')}${tab('tGal', `Photos (${gallery.length})`)}${tab('tRev', `Reviews (${reviews.length})`)}${tab('tMore', 'More offers')}${tab('tPol', 'Booking policies')}${tab('tAsk', `Inquiries (${questions.length})`)}
        </ul></div>
        <div class="tab-content pt-3">
          <div class="tab-pane fade show active" id="tDesc" role="tabpanel">
            <img src="${esc(t.cover_image)}" alt="${esc(t.title)}" class="w-100 rounded-4 mb-4 shadow-sm" style="aspect-ratio:16/9;object-fit:cover">
            <p class="lead">${esc(t.summary)}</p>
            ${(() => { const acts = FS.tourActivities(t); return acts.length ? `<div class="act-box mb-4"><div class="fw-bold mb-2"><i class="bi bi-stars text-terra me-1"></i>Activities on this trip</div><div class="act-row">${acts.map((a) => FS.activityBadge(a)).join('')}</div></div>` : ''; })()}
            ${(t.description || '').split(/\n\s*\n/).map((p) => `<p>${esc(p)}</p>`).join('')}
            ${t.highlights?.length ? `<h2 class="h4 mt-4">Highlights</h2>${list(t.highlights)}` : ''}
            ${days.length > 1 ? `<div class="d-flex flex-wrap gap-2 my-4">${days.map((d) => `<a class="btn btn-sm btn-outline-green" href="#day${d.day}">Day ${d.day}</a>`).join('')}</div>` : ''}
            <h2 class="h4 mt-4 mb-3">Day-by-day itinerary</h2>
            <div class="tour-endpoint mb-4"><div class="fw-bold"><i class="bi bi-airplane-engines me-1 text-terra"></i>Arrival</div><p class="small mb-0">${esc(t.arrival_info || 'We pick you up from your hotel or the airport at the start of the tour.')}</p></div>
            ${days.map(dayCard).join('')}
            <div class="tour-endpoint mb-4"><div class="fw-bold"><i class="bi bi-flag me-1 text-terra"></i>End of tour</div><p class="small mb-0">${esc(t.departure_info || 'We drop you at your hotel or the airport at the end of the tour.')}</p></div>
            <div class="row g-4 mt-1">
              <div class="col-md-6"><h2 class="h5">Included</h2>${list(t.includes)}</div>
              <div class="col-md-6"><h2 class="h5">Not included</h2>${list(t.excludes, 'x-list')}</div>
            </div>
          </div>

          <div class="tab-pane fade" id="tInfo" role="tabpanel">
            <h2 class="h4">Specification</h2>
            <table class="table info-table">${specs.map(([k, v]) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join('')}</table>
            ${days.length ? `<h3 class="h5 mt-4">Accommodation &amp; meals</h3><div class="table-responsive"><table class="table table-sm small"><thead><tr><th>Day</th><th>Main destination</th><th>Accommodation</th><th>Meals</th></tr></thead><tbody>${days.map((d) => `<tr><td>${d.day}</td><td>${esc(d.destination || d.title)}</td><td>${esc(d.accommodation || '-')}</td><td>${esc(d.meals || '-')}</td></tr>`).join('')}</tbody></table></div>` : ''}
          </div>

          <div class="tab-pane fade" id="tGal" role="tabpanel"><div class="row g-3">${gallery.map((g) => `<div class="col-6 col-md-4"><a href="${esc(g)}" target="_blank" rel="noopener"><img src="${esc(g)}" alt="${esc(t.title)} photo" class="w-100 rounded-3" style="aspect-ratio:4/3;object-fit:cover" loading="lazy"></a></div>`).join('')}</div></div>

          <div class="tab-pane fade" id="tRev" role="tabpanel">
            <h2 class="h4">User reviews</h2>
            <div class="row g-4 align-items-center mb-4">
              <div class="col-sm-4 text-center"><div class="rating-big">${t.rating ? t.rating.toFixed(1) : '0.0'}</div><div class="stars fs-5">${FS.stars(Math.round(t.rating || 0))}</div><div class="small text-muted">out of 5 · ${reviews.length} review${reviews.length === 1 ? '' : 's'}</div></div>
              <div class="col-sm-8">${(t.breakdown || []).map((b) => `<div class="d-flex align-items-center gap-2 small mb-1"><span style="width:52px">${b.stars} ★</span><div class="rating-bar"><span style="width:${Math.round((b.count / total) * 100)}%"></span></div><span style="width:24px" class="text-end">${b.count}</span></div>`).join('')}</div>
            </div>
            ${reviews.map((r) => `<div class="review-card mb-3"><div class="stars mb-1" aria-label="${r.rating} out of 5 stars">${FS.stars(r.rating)}</div>${r.title ? `<h3 class="h6 fw-bold">${esc(r.title)}</h3>` : ''}<p class="small mb-2" style="white-space:pre-wrap">${esc(r.body)}</p><div class="small text-muted">${esc(r.name)}${r.country ? ` · ${esc(r.country)}` : ''} · ${FS.fmtDate(r.created_at)}</div></div>`).join('') || '<p class="text-muted">There are no reviews yet. Be the first to review this tour!</p>'}
            <div class="feature-box mt-3"><h3 class="h5">Write a review</h3><p class="small text-muted">Your email is never shown. Reviews appear after a quick check by our team.</p>
              <form id="tourReview" class="row g-3" novalidate>
                <div class="hp-field" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"></div>
                <input type="hidden" name="tour_id" value="${esc(t.id)}">
                <div class="col-12"><span class="form-label d-block" id="trRatingLabel">Your rating *</span>
                  <div class="star-input" role="radiogroup" aria-labelledby="trRatingLabel">
                    ${[5, 4, 3, 2, 1].map((n) => `<input type="radio" id="tr${n}" name="rating" value="${n}" ${n === 5 ? 'required' : ''}><label for="tr${n}" title="${['', 'Very poor', 'Not that bad', 'Average', 'Good', 'Perfect'][n]}">★</label>`).join('')}
                  </div></div>
                <div class="col-sm-6"><label class="form-label" for="trName">Name *</label><input class="form-control" id="trName" name="name" required maxlength="80"></div>
                <div class="col-sm-6"><label class="form-label" for="trEmail">Email *</label><input class="form-control" type="email" id="trEmail" name="email" required maxlength="200"></div>
                <div class="col-12"><label class="form-label" for="trTitle">Title</label><input class="form-control" id="trTitle" name="title" maxlength="120"></div>
                <div class="col-12"><label class="form-label" for="trBody">Your review *</label><textarea class="form-control" id="trBody" name="body" rows="4" required maxlength="3000"></textarea></div>
                <div class="col-12"><button class="btn btn-terra" type="submit"><i class="bi bi-star me-1"></i>Submit review</button></div>
              </form></div>
          </div>

          <div class="tab-pane fade" id="tMore" role="tabpanel">
            ${(t.related || []).length ? `<div class="row g-4">${t.related.map(FS.tourCard).join('')}</div>` : '<p class="text-muted">No more offers for this tour yet. <a href="/tours.html">See all tours</a>.</p>'}
          </div>

          <div class="tab-pane fade" id="tPol" role="tabpanel">
            <h2 class="h4">Booking policies</h2>
            <ul class="check-list">
              <li>No payment is needed to send a booking request. We confirm availability first, usually within 24 hours.</li>
              <li>${site.deposit_percent ? `A deposit of ${esc(site.deposit_percent)}% confirms your booking` : 'A deposit confirms your booking'}; the balance is due before you travel.</li>
              <li>Gorilla and chimpanzee permits are bought as soon as you book, so their cost is usually paid in full at booking.</li>
              <li>Prices are per person in US dollars and depend on group size, dates and accommodation.</li>
              <li>Pay by bank transfer, mobile money or card. <a href="/payments.html">See payment methods</a>.</li>
            </ul>
            <a class="btn btn-outline-green" href="/terms.html">Read the full booking conditions</a>
          </div>

          <div class="tab-pane fade" id="tAsk" role="tabpanel">
            <h2 class="h4">General inquiries</h2>
            <div class="d-flex flex-column gap-3 mb-4">
              ${questions.map((q) => `<div class="qa-item"><div class="small fw-bold"><i class="bi bi-question-circle me-1 text-terra"></i>${esc(q.question)}</div><div class="small text-muted mb-2">${esc(q.name)} · ${FS.fmtDate(q.created_at)}</div><div class="small" style="white-space:pre-wrap"><i class="bi bi-reply-fill me-1 text-success"></i>${esc(q.answer)}</div><div class="small text-muted mt-1">Answered by ${esc(q.answered_by || 'Freeport Safaris')}</div></div>`).join('') || '<p class="text-muted">There are no inquiries yet. Ask the first question below.</p>'}
            </div>
            <div class="feature-box"><h3 class="h5">Ask a question about this trip</h3><p class="small text-muted">We answer by email, and may show the answer here to help other travellers. Your email is never shown.</p>
              <form id="tourAsk" class="row g-3" novalidate>
                <div class="hp-field" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"></div>
                <div class="col-sm-6"><label class="form-label" for="aqName">Name *</label><input class="form-control" id="aqName" name="name" required maxlength="80"></div>
                <div class="col-sm-6"><label class="form-label" for="aqEmail">Email *</label><input class="form-control" type="email" id="aqEmail" name="email" required maxlength="200"></div>
                <div class="col-12"><label class="form-label" for="aqQ">Your question *</label><textarea class="form-control" id="aqQ" name="question" rows="3" required maxlength="2000" placeholder="e.g. Can we add a night at Lake Bunyonyi? Is this tour suitable for children?"></textarea></div>
                <div class="col-12"><button class="btn btn-terra" type="submit"><i class="bi bi-send me-1"></i>Send question</button></div>
              </form></div>
          </div>
        </div>
      </div>
      <div class="col-lg-4">
        <div class="filter-card">
          <div class="text-muted small">From</div>
          <div class="display-6 fw-bold text-terra mb-1">${money(t.price_usd)}</div>
          <div class="text-muted small mb-2">per person · ${t.duration_days} day${t.duration_days === 1 ? '' : 's'} · ${esc(t.style || t.category)}</div>
          ${t.rating ? `<div class="mb-2">${FS.ratingStars(t.rating, t.review_count)}</div>` : ''}
          ${t.badge ? `<span class="badge ${FS.badgeClass(t.badge)} mb-2">${esc(t.badge)}</span>` : ''}
          <button class="btn btn-terra btn-lg w-100 mb-2" id="bookThis"><i class="bi bi-calendar-check me-1"></i>Book Now</button>
          <button class="btn btn-outline-green w-100 mb-2" id="enquireThis"><i class="bi bi-chat-square-text me-1"></i>Click to enquire about this trip</button>
          <div class="d-flex gap-2 mb-2">
            <button class="btn btn-outline-secondary flex-fill compare-btn" data-compare="${esc(t.id)}"><i class="bi bi-layout-three-columns me-1"></i>Compare</button>
            <button class="btn btn-outline-danger flex-fill wish-inline" data-wish="${esc(t.id)}"><i class="bi bi-heart"></i> Wishlist</button>
          </div>
          <a class="btn btn-success w-100 mb-3" target="_blank" rel="noopener" href="https://wa.me/256784857562?text=${encodeURIComponent(`Hello Freeport Safaris, I'm interested in the ${t.title}. ${location.href}`)}"><i class="bi bi-whatsapp me-1"></i>Ask on WhatsApp</a>
          <ul class="list-unstyled small mb-0 lh-lg">
            <li><i class="bi bi-check2-circle text-success me-2"></i>No payment needed to request</li>
            <li><i class="bi bi-check2-circle text-success me-2"></i>Private tour, flexible dates</li>
            <li><i class="bi bi-check2-circle text-success me-2"></i>Reply within 24 hours</li>
          </ul>
        </div>
      </div></div></div>
      <div class="sticky-book" id="stickyBook"><div class="container d-flex align-items-center justify-content-between gap-2">
        <div class="d-none d-sm-block"><strong>${esc(t.title)}</strong><br><span class="text-terra fw-bold">${money(t.price_usd)}</span> <small class="text-muted">/ person</small></div>
        <div class="d-sm-none"><span class="text-terra fw-bold">${money(t.price_usd)}</span> <small class="text-muted">/ person</small></div>
        <div class="d-flex gap-2"><button class="btn btn-outline-green" data-enquire>Enquire</button><button class="btn btn-terra" data-book="${esc(t.id)}">Book Now</button></div>
      </div></div>`;

    const openTab = (id) => { bootstrap.Tab.getOrCreateInstance(document.querySelector(`[data-bs-target="#${id}"]`)).show(); document.querySelector('.tour-tabs').scrollIntoView({ behavior: 'smooth' }); };
    document.getElementById('enquireThis').addEventListener('click', () => openTab('tAsk'));
    document.querySelector('[data-enquire]').addEventListener('click', () => openTab('tAsk'));
    if (location.hash === '#reviews') openTab('tRev');
    if (location.hash === '#ask') openTab('tAsk');
    document.getElementById('bookThis').addEventListener('click', () => openBooking(t.id, { date: qs('date'), guests: qs('guests') }));
    document.getElementById('tourReview').addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = await FS.submitForm(e.target, '/api/reviews');
      if (data) FS.toast(data.message);
    });
    document.getElementById('tourAsk').addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = await FS.submitForm(e.target, `/api/tours/${encodeURIComponent(t.slug)}/questions`);
      if (data) FS.toast(data.message);
    });
    // Booking bar that follows you once the main booking box is out of view.
    const sticky = document.getElementById('stickyBook');
    new IntersectionObserver(([en]) => sticky.classList.toggle('show', !en.isIntersecting && en.boundingClientRect.top < 0)).observe(document.getElementById('bookThis'));
    FS.updateCompareBar();
    FS.updateWish();
  }

  if (slug) renderDetail(); else renderList();
})();
