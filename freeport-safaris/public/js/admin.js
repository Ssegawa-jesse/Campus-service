/* Freeport Safaris admin dashboard */
(() => {
  'use strict';
  const token = localStorage.getItem('fs-admin-token');
  let me = {};
  try { me = JSON.parse(localStorage.getItem('fs-admin') || '{}') || {}; } catch { me = {}; }
  const isAdmin = () => me.role !== 'operator';
  const initials = (n) => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
  const fmtDay = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const money = (n) => Number(n || 0).toLocaleString('en-US');

  function logout() {
    localStorage.removeItem('fs-admin-token');
    localStorage.removeItem('fs-admin');
    location.replace('/admin/login');
  }

  async function api(path, { method = 'GET', body, form } = {}) {
    const headers = { Authorization: `Bearer ${token}` };
    let payload;
    if (form) payload = form;
    else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
    const res = await fetch(`/api/admin${path}`, { method, headers, body: payload });
    if (res.status === 401) { logout(); throw new Error('Session expired'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  function toast(message, type = 'success') {
    let box = document.querySelector('.toast-container');
    if (!box) { box = document.createElement('div'); box.className = 'toast-container position-fixed top-0 end-0 p-3'; document.body.appendChild(box); }
    const el = document.createElement('div');
    el.className = `toast text-bg-${type === 'error' ? 'danger' : 'success'} border-0`;
    el.setAttribute('role', 'status');
    el.innerHTML = `<div class="d-flex"><div class="toast-body">${esc(message)}</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>`;
    box.appendChild(el);
    new bootstrap.Toast(el, { delay: 4000 }).show();
    el.addEventListener('hidden.bs.toast', () => el.remove());
  }
  const run = async (fn, okMsg) => { try { const r = await fn(); if (okMsg) toast(okMsg); return r; } catch (e) { toast(e.message, 'error'); return null; } };

  function applyRole() {
    document.body.classList.toggle('role-operator', !isAdmin());
    document.getElementById('whoami').innerHTML = `Signed in as <strong>${esc(me.name || me.email || '')}</strong> · ${isAdmin() ? (esc(me.title) || 'Administrator') : `Partner operator${me.company ? ` (${esc(me.company)})` : ''}`}`;
    document.querySelector('.label-tours').textContent = isAdmin() ? 'Tour packages' : 'My tours';
  }
  applyRole();
  document.getElementById('logout').addEventListener('click', (e) => { e.preventDefault(); logout(); });
  document.getElementById('burger').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));

  /* ---------- tabs ---------- */
  const titles = { overview: 'Overview', bookings: 'Bookings manager', tours: 'Tour package manager', blog: 'Daily blog & photo uploader', moderation: 'Comments & reviews moderation', messages: 'Messages inbox', people: 'Partner operators & staff', site: 'Website images & text', email: 'Email settings', account: 'My profile' };
  const adminTabs = ['blog', 'moderation', 'messages', 'people', 'site', 'email'];
  const loaders = {};
  function showTab() {
    const tab = (location.hash || '#overview').slice(1);
    let key = titles[tab] ? tab : 'overview';
    if (!isAdmin() && adminTabs.includes(key)) key = 'overview';
    document.querySelectorAll('[data-section]').forEach((s) => s.classList.toggle('d-none', s.dataset.section !== key));
    document.querySelectorAll('[data-tab]').forEach((a) => a.classList.toggle('active', a.dataset.tab === key));
    document.getElementById('tabTitle').textContent = key === 'tours' && !isAdmin() ? 'My tours' : titles[key];
    document.getElementById('sidebar').classList.remove('open');
    loaders[key]?.();
  }
  window.addEventListener('hashchange', showTab);

  async function refreshBadges() {
    const s = await run(() => api('/stats'));
    if (!s) return null;
    const set = (id, n) => { document.getElementById(id).textContent = n || ''; };
    set('bBookings', s.pendingBookings);
    if (s.role === 'operator') return s;
    set('bModeration', s.pendingComments + s.pendingReviews + (s.pendingQuestions || 0));
    set('qPending', s.pendingQuestions);
    set('bMessages', s.unread);
    set('cPending', s.pendingComments);
    set('rPending', s.pendingReviews);
    set('bPeople', s.pendingOperators);
    set('bTours', s.toursToReview);
    set('bEmail', s.mailMode === 'console' || s.mailError ? '!' : '');
    return s;
  }

  const statusBadge = (s) => `<span class="badge rounded-pill status-${esc(s)}">${esc(s)}</span>`;

  /* ---------- overview ---------- */
  loaders.overview = async () => {
    const s = await refreshBadges();
    const card = (n, l, icon, href) => `<div class="col-6 col-xl-3"><a href="${href}" class="text-decoration-none"><div class="stat-card"><i class="bi ${icon} text-terra fs-4"></i><div class="num mt-2">${n}</div><div class="lbl">${l}</div></div></a></div>`;
    const alerts = [];
    if (s?.role === 'operator') {
      document.getElementById('stats').innerHTML = card(s.tours, 'My tours', 'bi-map', '#tours') + card(s.liveTours, 'Live on the website', 'bi-globe2', '#tours') +
        card(s.bookings, 'Bookings on my tours', 'bi-calendar-check', '#bookings') + card(s.pendingBookings, 'Waiting for confirmation', 'bi-hourglass-split', '#bookings');
      if (!me.photo) alerts.push(['info', 'bi-camera', 'Add your photo or company logo so travellers recognise you.', '#account', 'Edit my profile']);
      if (!s.tours) alerts.push(['info', 'bi-plus-circle', 'Add your first tour package. Our team reviews it and then publishes it on the website.', '#tours', 'Add a tour']);
    } else if (s) {
      if (s.mailMode === 'console') alerts.push(['danger', 'bi-envelope-x', '<strong>Emails are not being sent.</strong> Clients will not receive booking confirmations until you connect an email account.', '#email', 'Set up email']);
      else if (s.mailError) alerts.push(['warning', 'bi-exclamation-triangle', `<strong>The last email failed:</strong> ${esc(s.mailError)}`, '#email', 'Check email settings']);
      if (s.pendingOperators) alerts.push(['warning', 'bi-people', `${s.pendingOperators} partner operator application(s) waiting for your approval.`, '#people', 'Review']);
      if (s.toursToReview) alerts.push(['warning', 'bi-map', `${s.toursToReview} operator tour(s) waiting to be reviewed and published.`, '#tours', 'Review tours']);
    }
    document.getElementById('alerts').innerHTML = alerts.map(([t, i, msg, href, btn]) => `<div class="alert alert-${t} d-flex flex-wrap align-items-center gap-2 justify-content-between"><span><i class="bi ${i} me-2"></i>${msg}</span><a class="btn btn-sm btn-${t === 'info' ? 'primary' : t} text-nowrap" href="${href}">${btn}</a></div>`).join('');
    if (s && s.role !== 'operator') {
      document.getElementById('stats').innerHTML = card(s.pendingBookings, 'Pending bookings', 'bi-hourglass-split', '#bookings') + card(s.bookings, 'Total bookings', 'bi-calendar-check', '#bookings') +
        card(s.pendingComments + s.pendingReviews, 'Awaiting approval', 'bi-chat-square-heart', '#moderation') + card(s.unread, 'Unread messages', 'bi-envelope', '#messages');
    }
    if (isAdmin()) {
      const recent = (await run(() => api('/messages'))) || [];
      const typeLabel = { general: 'Message', custom_trip: 'Quote request', assistant: 'Freeport AI chat' };
      document.getElementById('recentMessages').innerHTML = recent.length ? `<div class="list-group list-group-flush">${recent.slice(0, 5).map((m) => `<a href="#messages" class="list-group-item list-group-item-action px-0 ${m.is_read ? '' : 'fw-bold'}">
        <div class="d-flex justify-content-between gap-2"><span>${m.is_read ? '' : '<span class="badge bg-warning text-dark me-1">New</span>'}${esc(m.name)} <small class="text-muted fw-normal">· ${typeLabel[m.type] || 'Message'}</small></span><small class="text-muted fw-normal text-nowrap">${fmt(m.created_at)}</small></div>
        <div class="small text-muted fw-normal text-truncate">${esc(m.body)}</div></a>`).join('')}</div>` : '<p class="text-muted mb-0">No messages yet. Messages from the contact page, quote form, "Send us a message" button and Freeport AI arrive here.</p>';
    }
    const bookings = await run(() => api('/bookings'));
    if (bookings) {
      document.getElementById('recentBookings').innerHTML = bookings.length ? `<div class="table-responsive"><table class="table table-sm mb-0"><tbody>${bookings.slice(0, 6).map((b) =>
        `<tr><td><strong>${esc(b.full_name)}</strong><br><small class="text-muted">${esc(b.tour_title)}</small></td><td class="small">${fmtDay(b.travel_date)}</td><td>${statusBadge(b.status)}</td></tr>`).join('')}</tbody></table></div>`
        : '<p class="text-muted mb-0">No bookings yet.</p>';
    }
  };

  /* ---------- bookings ---------- */
  let bookings = [];
  let bookingStatus = '';
  function renderBookings() {
    const q = document.getElementById('bookingSearch').value.toLowerCase();
    const list = bookings.filter((b) => (!bookingStatus || b.status === bookingStatus) && (!q || `${b.reference} ${b.full_name} ${b.email} ${b.phone} ${b.tour_title}`.toLowerCase().includes(q)));
    const wa = (p) => String(p).replace(/[^\d]/g, '').replace(/^0/, '256');
    document.getElementById('bookingRows').innerHTML = list.map((b) => `<tr>
      <td><code>${esc(b.reference)}</code><br><small class="text-muted">${fmt(b.created_at)}</small></td>
      <td><strong>${esc(b.full_name)}</strong><br><a href="mailto:${esc(b.email)}" class="small">${esc(b.email)}</a><br>
        <a href="https://wa.me/${wa(b.phone)}" target="_blank" rel="noopener" class="small text-success"><i class="bi bi-whatsapp"></i> ${esc(b.phone)}</a></td>
      <td>${esc(b.tour_title)}${b.special_requests ? `<br><small class="text-muted" title="${esc(b.special_requests)}"><i class="bi bi-chat-left-text"></i> ${esc(b.special_requests.slice(0, 60))}${b.special_requests.length > 60 ? '…' : ''}</small>` : ''}</td>
      <td class="text-nowrap">${fmtDay(b.travel_date)}</td>
      <td class="text-nowrap">${b.adults} adult${b.adults === 1 ? '' : 's'}${b.children ? `, ${b.children} child${b.children === 1 ? '' : 'ren'}` : ''}</td>
      <td>${statusBadge(b.status)}</td>
      <td class="text-end text-nowrap">${!isAdmin() ? '<span class="small text-muted">Confirmed by Freeport</span>' : `
        <div class="btn-group btn-group-sm" role="group" aria-label="Set status">
          <button class="btn btn-outline-warning" data-bstatus="Pending" data-id="${b.id}" ${b.status === 'Pending' ? 'disabled' : ''}>Pending</button>
          <button class="btn btn-outline-success" data-bstatus="Confirmed" data-id="${b.id}" ${b.status === 'Confirmed' ? 'disabled' : ''}>Confirm</button>
          <button class="btn btn-outline-danger" data-bstatus="Cancelled" data-id="${b.id}" ${b.status === 'Cancelled' ? 'disabled' : ''}>Cancel</button>
        </div>
        <button class="btn btn-sm btn-link text-danger" data-bdelete="${b.id}" aria-label="Delete booking"><i class="bi bi-trash"></i></button>`}
      </td></tr>`).join('') || '<tr><td colspan="7" class="text-center text-muted py-4">No bookings found.</td></tr>';
  }
  loaders.bookings = async () => { bookings = (await run(() => api('/bookings'))) || []; renderBookings(); refreshBadges(); };
  document.getElementById('bookingSearch').addEventListener('input', renderBookings);
  document.getElementById('bookingFilter').addEventListener('click', (e) => {
    const b = e.target.closest('[data-status]');
    if (!b) return;
    bookingStatus = b.dataset.status;
    document.querySelectorAll('#bookingFilter .btn').forEach((x) => x.classList.toggle('active', x === b));
    renderBookings();
  });
  document.getElementById('bookingRows').addEventListener('click', async (e) => {
    const s = e.target.closest('[data-bstatus]');
    if (s) {
      const status = s.dataset.bstatus;
      if (status === 'Cancelled' && !confirm('Cancel this booking? The client will be emailed.')) return;
      const r = await run(() => api(`/bookings/${s.dataset.id}/status`, { method: 'PATCH', body: { status } }), status === 'Confirmed' ? 'Booking confirmed. The client has been emailed their trip confirmation.' : `Booking marked ${status}.`);
      if (r) loaders.bookings();
    }
    const d = e.target.closest('[data-bdelete]');
    if (d && confirm('Delete this booking permanently?')) { await run(() => api(`/bookings/${d.dataset.bdelete}`, { method: 'DELETE' }), 'Booking deleted.'); loaders.bookings(); }
  });
  document.getElementById('exportCsv').addEventListener('click', () => {
    const cols = ['reference', 'created_at', 'full_name', 'email', 'phone', 'tour_title', 'travel_date', 'adults', 'children', 'status', 'special_requests'];
    const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [cols.join(','), ...bookings.map((b) => cols.map((c) => cell(b[c])).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `freeport-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  });

  /* ---------- image uploader (shared by tours and posts) ---------- */
  const images = { tour: [], post: [], hero: [] };
  const coverIdx = { tour: 0, post: 0, hero: 0 };
  const previewBox = { tour: 'tourImages', post: 'postImages', hero: 'heroImages' };
  function renderImages(kind) {
    const box = document.getElementById(previewBox[kind]);
    box.innerHTML = images[kind].map((src, i) => `<div class="item ${i === coverIdx[kind] ? 'cover' : ''}">
      <img src="${esc(src)}" alt="Photo ${i + 1}">
      <button type="button" class="btn btn-danger" data-remove="${i}" aria-label="Remove photo">&times;</button>
      ${i === coverIdx[kind] ? `<span class="badge bg-warning text-dark cover-tag">${kind === 'hero' ? 'First' : 'Cover'}</span>` : `<button type="button" class="btn btn-light cover-tag badge text-dark border" data-cover="${i}" style="position:absolute;width:auto;height:auto;top:auto;right:auto;border-radius:4px">★ ${kind === 'hero' ? 'Show first' : 'Cover'}</button>`}
    </div>`).join('');
    box.onclick = (e) => {
      const r = e.target.closest('[data-remove]');
      const c = e.target.closest('[data-cover]');
      if (r) { const i = Number(r.dataset.remove); images[kind].splice(i, 1); if (coverIdx[kind] >= images[kind].length || coverIdx[kind] === i) coverIdx[kind] = 0; else if (i < coverIdx[kind]) coverIdx[kind] -= 1; }
      if (c) coverIdx[kind] = Number(c.dataset.cover);
      renderImages(kind);
    };
  }
  // Phone photos can be 5-10 MB. Shrink them to at most 2000 px before uploading: pages load faster
  // and uploads stay under Vercel's 4.5 MB request limit. GIFs and small files are sent as they are.
  async function shrinkImage(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 900 * 1024) return file;
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
      if (!blob || blob.size >= file.size) return file;
      return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
    } catch { return file; }
  }

  async function uploadFiles(kind, files) {
    const list = [...files].filter((f) => f.type.startsWith('image/'));
    if (!list.length) return;
    const zone = document.querySelector(`.dropzone[data-target=${kind}]`);
    zone.insertAdjacentHTML('afterbegin', `<div class="uploading"><span class="spinner-border spinner-border-sm me-2"></span>Uploading ${list.length} photo(s)…</div>`);
    try {
      for (let i = 0; i < list.length; i += 3) {
        const fd = new FormData();
        for (const f of list.slice(i, i + 3)) fd.append('images', await shrinkImage(f));
        const { urls } = await api('/upload', { method: 'POST', form: fd });
        images[kind].push(...urls);
        renderImages(kind);
      }
      toast(`${list.length} photo(s) uploaded.`);
    } catch (e) { toast(e.message, 'error'); }
    zone.querySelector('.uploading')?.remove();
  }
  document.querySelectorAll('.dropzone').forEach((zone) => {
    const kind = zone.dataset.target;
    const input = zone.querySelector('input[type=file]');
    zone.addEventListener('click', (e) => { if (e.target !== input) input.click(); });
    input.addEventListener('change', () => { uploadFiles(kind, input.files); input.value = ''; });
    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('drag'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('drag'));
    zone.addEventListener('drop', (e) => { e.preventDefault(); zone.classList.remove('drag'); uploadFiles(kind, e.dataTransfer.files); });
  });
  async function uploadOne(file) {
    if (!file || !file.type.startsWith('image/')) throw new Error('Please choose an image file.');
    const fd = new FormData();
    fd.append('images', await shrinkImage(file));
    const { urls } = await api('/upload', { method: 'POST', form: fd });
    return urls[0];
  }
  const orderedImages = (kind) => {
    const list = images[kind].slice();
    if (coverIdx[kind] > 0 && coverIdx[kind] < list.length) list.unshift(list.splice(coverIdx[kind], 1)[0]);
    return list;
  };

  /* ---------- tours ---------- */
  let tours = [];
  const tourModal = () => bootstrap.Modal.getOrCreateInstance('#tourModal');
  loaders.tours = async () => {
    if (!isAdmin()) document.getElementById('toursHelp').textContent = 'Add and edit your tour packages. Each new tour or change is reviewed by Freeport Safaris before it appears on the website.';
    tours = (await run(() => api('/tours'))) || [];
    document.getElementById('tourRows').innerHTML = tours.map((t) => `<tr>
      <td><img class="thumb" src="${esc(t.cover_image)}" alt=""></td>
      <td><strong>${esc(t.title)}</strong>${t.featured ? ' <span class="badge bg-warning text-dark">Featured</span>' : ''}<br><small class="text-muted">${esc(t.destination)} · ${esc(t.category)}</small></td>
      <td>${esc(t.country)}</td><td>${t.duration_days}</td><td>${money(t.price_usd)}</td>
      <td>${t.active ? '<span class="badge bg-success">Published</span>' : t.owner_id ? '<span class="badge bg-warning text-dark">Waiting for approval</span>' : '<span class="badge bg-secondary">Hidden</span>'}${t.owner_name && isAdmin() ? `<br><small class="text-muted">by ${esc(t.owner_name)}</small>` : ''}</td>
      <td class="text-end text-nowrap">${isAdmin() && !t.active ? `<button class="btn btn-sm btn-success" data-tpublish="${t.id}"><i class="bi bi-check-lg"></i> Publish</button>` : ''}
        ${t.active ? `<a class="btn btn-sm btn-link" href="/tours.html?tour=${encodeURIComponent(t.slug)}" target="_blank" rel="noopener" aria-label="View"><i class="bi bi-eye"></i></a>` : ''}
        <button class="btn btn-sm btn-outline-green" data-tedit="${t.id}">Edit</button>
        <button class="btn btn-sm btn-link text-danger" data-tdelete="${t.id}" aria-label="Delete tour"><i class="bi bi-trash"></i></button></td></tr>`).join('') || '<tr><td colspan="7" class="text-center text-muted py-4">No tours yet.</td></tr>';
  };
  /* Day-by-day itinerary editor: one card per day with photo, destination, story and activities. */
  const dayEditor = document.getElementById('dayEditor');
  function dayRow(d = {}) {
    const div = document.createElement('div');
    div.className = 'day-row border rounded-3 p-3 bg-white';
    div.dataset.image = d.image || '';
    div.innerHTML = `<div class="d-flex justify-content-between align-items-center mb-2"><strong class="day-label"></strong>
        <div class="btn-group btn-group-sm"><button type="button" class="btn btn-outline-secondary" data-day-up aria-label="Move day up"><i class="bi bi-arrow-up"></i></button>
        <button type="button" class="btn btn-outline-danger" data-day-del aria-label="Remove day"><i class="bi bi-trash"></i></button></div></div>
      <div class="row g-2">
        <div class="col-md-3"><div class="day-photo" role="button" tabindex="0" aria-label="Add or change this day's photo"></div><input type="file" accept="image/*" hidden class="d-file">
          <button type="button" class="btn btn-sm btn-link text-danger p-0 d-remove-photo">Remove photo</button></div>
        <div class="col-md-9 row g-2 m-0 p-0">
          <div class="col-md-6"><input class="form-control form-control-sm d-title" placeholder="Day title, e.g. Gorilla trekking" maxlength="150" aria-label="Day title"></div>
          <div class="col-md-6"><input class="form-control form-control-sm d-dest" placeholder="Main destination, e.g. Bwindi NP" maxlength="150" aria-label="Main destination"></div>
          <div class="col-12"><textarea class="form-control form-control-sm d-details" rows="3" placeholder="What happens today?" maxlength="3000" aria-label="Day description"></textarea></div>
          <div class="col-12"><textarea class="form-control form-control-sm d-acts" rows="3" placeholder="Activities, one per line (e.g. Ranger briefing at 7:30 am)" aria-label="Activities, one per line"></textarea></div>
          <div class="col-md-7"><input class="form-control form-control-sm d-acc" placeholder="Accommodation" maxlength="200" aria-label="Accommodation"></div>
          <div class="col-md-5"><input class="form-control form-control-sm d-meals" placeholder="Meals, e.g. Breakfast, lunch & dinner" maxlength="120" aria-label="Meals"></div>
        </div>
      </div>`;
    div.querySelector('.d-title').value = d.title || '';
    div.querySelector('.d-dest').value = d.destination || '';
    div.querySelector('.d-details').value = d.details || '';
    div.querySelector('.d-acts').value = (d.activities || []).join('\n');
    div.querySelector('.d-acc').value = d.accommodation || '';
    div.querySelector('.d-meals').value = d.meals || '';
    renderDayPhoto(div);
    return div;
  }
  function renderDayPhoto(row) {
    const box = row.querySelector('.day-photo');
    box.innerHTML = row.dataset.image ? `<img src="${esc(row.dataset.image)}" alt="">` : '<div><i class="bi bi-camera fs-4 d-block"></i><small>Add photo</small></div>';
    row.querySelector('.d-remove-photo').hidden = !row.dataset.image;
  }
  function numberDays() { dayEditor.querySelectorAll('.day-row').forEach((r, i) => { r.querySelector('.day-label').textContent = `Day ${i + 1}`; }); }
  function renderDays(list) { dayEditor.innerHTML = ''; list.forEach((d) => dayEditor.appendChild(dayRow(d))); numberDays(); }
  function collectDays() {
    return [...dayEditor.querySelectorAll('.day-row')].map((r) => ({
      title: r.querySelector('.d-title').value, destination: r.querySelector('.d-dest').value, details: r.querySelector('.d-details').value,
      activities: r.querySelector('.d-acts').value, accommodation: r.querySelector('.d-acc').value, meals: r.querySelector('.d-meals').value, image: r.dataset.image,
    })).filter((d) => d.title || d.details || d.destination);
  }
  document.getElementById('addDay').addEventListener('click', () => { const r = dayRow(); dayEditor.appendChild(r); numberDays(); r.querySelector('.d-title').focus(); });
  dayEditor.addEventListener('click', (e) => {
    const row = e.target.closest('.day-row');
    if (!row) return;
    if (e.target.closest('[data-day-del]') && confirm('Remove this day?')) { row.remove(); numberDays(); }
    if (e.target.closest('[data-day-up]') && row.previousElementSibling) { dayEditor.insertBefore(row, row.previousElementSibling); numberDays(); }
    if (e.target.closest('.day-photo')) row.querySelector('.d-file').click();
    if (e.target.closest('.d-remove-photo')) { row.dataset.image = ''; renderDayPhoto(row); }
  });
  dayEditor.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.day-photo')) { e.preventDefault(); e.target.closest('.day-row').querySelector('.d-file').click(); } });
  dayEditor.addEventListener('change', async (e) => {
    if (!e.target.classList.contains('d-file')) return;
    const row = e.target.closest('.day-row');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const url = await run(() => uploadOne(file), 'Day photo uploaded.');
    if (url) { row.dataset.image = url; renderDayPhoto(row); }
  });

  function openTour(t = null) {
    const f = document.getElementById('tourForm');
    f.reset();
    f.classList.remove('was-validated');
    document.getElementById('tourModalTitle').textContent = t ? `Edit: ${t.title}` : 'New tour package';
    f.id.value = t?.id || '';
    if (t) {
      ['title', 'category', 'country', 'destination', 'duration_days', 'price_usd', 'summary', 'description'].forEach((k) => { f[k].value = t[k] ?? ''; });
      f.highlights.value = (t.highlights || []).join('\n');
      f.includes.value = (t.includes || []).join('\n');
      f.excludes.value = (t.excludes || []).join('\n');
      ['group_size', 'style', 'transport', 'arrival_info', 'departure_info'].forEach((k) => { f[k].value = t[k] || ''; });
      f.badge.value = t.badge || '';
      f.featured.checked = !!t.featured;
      f.active.checked = t.active !== false;
    }
    images.tour = t ? [...new Set([t.cover_image, ...(t.gallery || [])].filter(Boolean))] : [];
    coverIdx.tour = 0;
    renderImages('tour');
    renderDays(t?.itinerary?.length ? t.itinerary : [{}]);
    tourModal().show();
  }
  document.getElementById('tourRows').addEventListener('click', async (e) => {
    const ed = e.target.closest('[data-tedit]');
    if (ed) openTour(tours.find((t) => t.id === ed.dataset.tedit));
    const pub = e.target.closest('[data-tpublish]');
    if (pub) {
      const t = tours.find((x) => x.id === pub.dataset.tpublish);
      const r = await run(() => api(`/tours/${t.id}`, { method: 'PUT', body: { ...t, active: true } }), 'Tour published on the website.');
      if (r) { loaders.tours(); refreshBadges(); }
    }
    const del = e.target.closest('[data-tdelete]');
    if (del && confirm('Delete this tour package? This cannot be undone.')) { await run(() => api(`/tours/${del.dataset.tdelete}`, { method: 'DELETE' }), 'Tour deleted.'); loaders.tours(); }
  });
  document.getElementById('tourForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.checkValidity()) { f.classList.add('was-validated'); return; }
    const imgs = orderedImages('tour');
    const body = {
      title: f.title.value, category: f.category.value, country: f.country.value, destination: f.destination.value,
      duration_days: f.duration_days.value, price_usd: f.price_usd.value, summary: f.summary.value, description: f.description.value,
      highlights: f.highlights.value, itinerary: collectDays(), includes: f.includes.value, excludes: f.excludes.value,
      arrival_info: f.arrival_info.value, departure_info: f.departure_info.value,
      cover_image: imgs[0] || '', gallery: imgs, featured: f.featured.checked, active: f.active.checked,
      group_size: f.group_size.value, style: f.style.value, transport: f.transport.value, badge: f.badge.value,
    };
    const id = f.id.value;
    const r = await run(() => api(id ? `/tours/${id}` : '/tours', { method: id ? 'PUT' : 'POST', body }), isAdmin() ? 'Tour saved.' : 'Tour saved and sent to Freeport Safaris for review.');
    if (r) { tourModal().hide(); loaders.tours(); }
  });

  /* ---------- posts ---------- */
  let posts = [];
  const postModal = () => bootstrap.Modal.getOrCreateInstance('#postModal');
  loaders.blog = async () => {
    posts = (await run(() => api('/posts'))) || [];
    document.getElementById('postRows').innerHTML = posts.map((p) => `<tr>
      <td><img class="thumb" src="${esc(p.cover_image)}" alt=""></td>
      <td><strong>${esc(p.title)}</strong><br><small class="text-muted">${(p.images || []).length} photo(s)</small></td>
      <td>${esc(p.category)}</td><td class="text-nowrap">${fmtDay(p.published_at || p.created_at)}</td>
      <td>${p.published ? '<span class="badge bg-success">Published</span>' : '<span class="badge bg-secondary">Draft</span>'}</td>
      <td class="text-end text-nowrap">${p.published ? `<a class="btn btn-sm btn-link" href="/post.html?slug=${encodeURIComponent(p.slug)}" target="_blank" rel="noopener" aria-label="View"><i class="bi bi-eye"></i></a>` : ''}
        <button class="btn btn-sm btn-outline-green" data-pedit="${p.id}">Edit</button>
        <button class="btn btn-sm btn-link text-danger" data-pdelete="${p.id}" aria-label="Delete post"><i class="bi bi-trash"></i></button></td></tr>`).join('') || '<tr><td colspan="6" class="text-center text-muted py-4">No posts yet. Write your first daily post!</td></tr>';
  };
  function insertAtCursor(ta, text) {
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? start;
    ta.value = ta.value.slice(0, start) + text + ta.value.slice(end);
    ta.focus();
    ta.selectionStart = ta.selectionEnd = start + text.length;
  }
  const storyBox = document.getElementById('pContent');
  document.getElementById('insertPhoto').addEventListener('click', () => document.getElementById('inlinePhotoInput').click());
  document.getElementById('inlinePhotoInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const url = await run(() => uploadOne(file), 'Photo added to the story.');
    if (!url) return;
    const caption = (prompt('Caption for this photo (optional):', '') || '').replace(/[\[\]]/g, '');
    insertAtCursor(storyBox, `\n\n![${caption}](${url})\n\n`);
    if (!images.post.includes(url)) { images.post.push(url); renderImages('post'); }
  });
  document.getElementById('insertHeading').addEventListener('click', () => insertAtCursor(storyBox, '\n\n## New heading\n\n'));
  document.getElementById('insertBold').addEventListener('click', () => {
    const sel = storyBox.value.slice(storyBox.selectionStart, storyBox.selectionEnd) || 'bold text';
    insertAtCursor(storyBox, `**${sel}**`);
  });

  function openPost(p = null) {
    const f = document.getElementById('postForm');
    f.reset();
    f.classList.remove('was-validated');
    document.getElementById('postModalTitle').textContent = p ? `Edit: ${p.title}` : `New post · ${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}`;
    f.id.value = p?.id || '';
    f.author.value = p?.author || me.name || '';
    if (p) {
      ['title', 'category', 'excerpt', 'content'].forEach((k) => { f[k].value = p[k] ?? ''; });
      f.published.checked = !!p.published;
    }
    images.post = p ? [...new Set([p.cover_image, ...(p.images || [])].filter(Boolean))] : [];
    coverIdx.post = 0;
    renderImages('post');
    postModal().show();
  }
  document.getElementById('postRows').addEventListener('click', async (e) => {
    const ed = e.target.closest('[data-pedit]');
    if (ed) openPost(posts.find((p) => p.id === ed.dataset.pedit));
    const del = e.target.closest('[data-pdelete]');
    if (del && confirm('Delete this post and its comments from the blog?')) { await run(() => api(`/posts/${del.dataset.pdelete}`, { method: 'DELETE' }), 'Post deleted.'); loaders.blog(); }
  });
  document.getElementById('postForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.checkValidity()) { f.classList.add('was-validated'); return; }
    const imgs = orderedImages('post');
    const body = { title: f.title.value, category: f.category.value, excerpt: f.excerpt.value, content: f.content.value, author: f.author.value, published: f.published.checked, images: imgs, cover_image: imgs[0] || '' };
    const id = f.id.value;
    const r = await run(() => api(id ? `/posts/${id}` : '/posts', { method: id ? 'PUT' : 'POST', body }), f.published.checked ? 'Post published!' : 'Draft saved.');
    if (r) { postModal().hide(); loaders.blog(); }
  });

  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-action]');
    if (!a) return;
    if (a.dataset.action === 'new-tour') openTour();
    if (a.dataset.action === 'new-post') openPost();
  });

  /* ---------- moderation ---------- */
  let modKind = 'comments';
  let modStatus = 'pending';
  function renderQuestions(rows) {
    const map = { pending: 'pending', approved: 'answered' };
    const list = rows.filter((q) => !modStatus || q.status === map[modStatus]);
    const label = { pending: ['bg-warning text-dark', 'Waiting for an answer'], answered: ['bg-success', 'Answered · shown on the tour'], hidden: ['bg-secondary', 'Answered privately'] };
    document.getElementById('modList').innerHTML = list.map((q) => `<div class="mod-item bg-white ${q.status === 'pending' ? 'pending' : 'approved'}">
      <div class="d-flex justify-content-between flex-wrap gap-2">
        <div><strong>${esc(q.name)}</strong> <a href="mailto:${esc(q.email)}" class="small">${esc(q.email)}</a><br>
          <small class="text-muted">${fmt(q.created_at)} · about <a href="/tours.html?tour=${encodeURIComponent(q.tour_slug || '')}#ask" target="_blank" rel="noopener">${esc(q.tour_title)}</a></small></div>
        <span class="badge ${label[q.status]?.[0] || 'bg-secondary'} align-self-start">${label[q.status]?.[1] || esc(q.status)}</span>
      </div>
      <p class="mb-2 mt-2 fw-bold" style="white-space:pre-wrap"><i class="bi bi-question-circle me-1 text-terra"></i>${esc(q.question)}</p>
      <form class="q-answer" data-q="${q.id}">
        <textarea class="form-control form-control-sm mb-2" rows="3" required maxlength="4000" placeholder="Type your answer…" aria-label="Answer">${esc(q.answer || '')}</textarea>
        <div class="d-flex gap-2 flex-wrap">
          <button class="btn btn-sm btn-success" data-publish="1"><i class="bi bi-send me-1"></i>${q.answer ? 'Update answer &amp; email' : 'Answer, email &amp; show on tour'}</button>
          <button class="btn btn-sm btn-outline-secondary" data-publish="0">Answer by email only</button>
          ${q.status === 'answered' ? `<button type="button" class="btn btn-sm btn-outline-secondary" data-qhide="${q.id}">Hide from tour</button>` : ''}
          ${q.status === 'hidden' && q.answer ? `<button type="button" class="btn btn-sm btn-outline-success" data-qshow="${q.id}">Show on tour</button>` : ''}
          <button type="button" class="btn btn-sm btn-outline-danger" data-qdel="${q.id}"><i class="bi bi-trash"></i></button>
        </div>
      </form></div>`).join('') || `<div class="panel text-center text-muted">No questions here. ${modStatus === 'pending' ? 'All caught up! 🎉' : ''}</div>`;
  }

  loaders.moderation = async () => {
    refreshBadges();
    if (modKind === 'questions') { renderQuestions((await run(() => api('/questions'))) || []); return; }
    const rows = (await run(() => api(`/${modKind}`))) || [];
    const list = rows.filter((r) => !modStatus || r.status === modStatus);
    document.getElementById('modList').innerHTML = list.map((r) => `<div class="mod-item bg-white ${r.status}">
      <div class="d-flex justify-content-between flex-wrap gap-2">
        <div><strong>${esc(r.name)}</strong> <a href="mailto:${esc(r.email)}" class="small">${esc(r.email)}</a>${r.country ? ` <span class="small text-muted">· ${esc(r.country)}</span>` : ''}<br>
          <small class="text-muted">${fmt(r.created_at)} · ${modKind === 'comments' ? `on <a href="/post.html?slug=${encodeURIComponent(r.post_slug || '')}" target="_blank" rel="noopener">${esc(r.post_title)}</a>` : `<span class="stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>`}</small></div>
        <span class="badge ${r.status === 'approved' ? 'bg-success' : 'bg-warning text-dark'} align-self-start">${r.status === 'approved' ? 'Published' : 'Pending approval'}</span>
      </div>
      ${r.title ? `<div class="fw-bold mt-2">${esc(r.title)}</div>` : ''}
      <p class="mb-2 mt-2" style="white-space:pre-wrap">${esc(r.body)}</p>
      <div class="d-flex gap-2 flex-wrap">
        ${r.status === 'approved' ? `<button class="btn btn-sm btn-outline-secondary" data-munpub="${r.id}">Unpublish</button>` : `<button class="btn btn-sm btn-success" data-mapprove="${r.id}"><i class="bi bi-check-lg me-1"></i>Approve &amp; Publish</button>`}
        <a class="btn btn-sm btn-outline-green" href="mailto:${esc(r.email)}?subject=${encodeURIComponent('Re: your ' + (modKind === 'comments' ? 'comment' : 'review') + ' on Freeport Safaris')}"><i class="bi bi-reply me-1"></i>Reply</a>
        <button class="btn btn-sm btn-outline-danger" data-mdelete="${r.id}"><i class="bi bi-trash me-1"></i>Delete</button>
      </div></div>`).join('') || `<div class="panel text-center text-muted">Nothing here. ${modStatus === 'pending' ? 'All caught up! 🎉' : ''}</div>`;
  };
  document.querySelectorAll('[data-mod]').forEach((b) => b.addEventListener('click', () => {
    modKind = b.dataset.mod;
    document.querySelectorAll('[data-mod]').forEach((x) => x.classList.toggle('active', x === b));
    loaders.moderation();
  }));
  document.getElementById('modFilter').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mstatus]');
    if (!b) return;
    modStatus = b.dataset.mstatus;
    document.querySelectorAll('#modFilter .btn').forEach((x) => x.classList.toggle('active', x === b));
    loaders.moderation();
  });
  document.getElementById('modList').addEventListener('submit', async (e) => {
    const form = e.target.closest('.q-answer');
    if (!form) return;
    e.preventDefault();
    const publish = e.submitter?.dataset.publish !== '0';
    const answer = form.querySelector('textarea').value.trim();
    if (!answer) { toast('Please type an answer.', 'error'); return; }
    const r = await run(() => api(`/questions/${form.dataset.q}/answer`, { method: 'POST', body: { answer, publish } }), publish ? 'Answer emailed and shown on the tour page.' : 'Answer emailed.');
    if (r) loaders.moderation();
  });
  document.getElementById('modList').addEventListener('click', async (e) => {
    const qh = e.target.closest('[data-qhide]');
    const qs = e.target.closest('[data-qshow]');
    const qd = e.target.closest('[data-qdel]');
    if (qh || qs) { await run(() => api(`/questions/${(qh || qs).dataset.qhide || (qh || qs).dataset.qshow}`, { method: 'PATCH', body: { status: qh ? 'hidden' : 'answered' } }), qh ? 'Hidden from the tour page.' : 'Shown on the tour page.'); loaders.moderation(); return; }
    if (qd) { if (confirm('Delete this question?')) { await run(() => api(`/questions/${qd.dataset.qdel}`, { method: 'DELETE' }), 'Deleted.'); loaders.moderation(); } return; }
    const ap = e.target.closest('[data-mapprove]');
    const up = e.target.closest('[data-munpub]');
    const del = e.target.closest('[data-mdelete]');
    if (ap) await run(() => api(`/${modKind}/${ap.dataset.mapprove}/approve`, { method: 'PATCH' }), 'Approved and published.');
    else if (up) await run(() => api(`/${modKind}/${up.dataset.munpub}/unpublish`, { method: 'PATCH' }), 'Unpublished.');
    else if (del && confirm('Delete permanently?')) await run(() => api(`/${modKind}/${del.dataset.mdelete}`, { method: 'DELETE' }), 'Deleted.');
    else return;
    loaders.moderation();
  });

  /* ---------- messages ---------- */
  let msgs = [];
  loaders.messages = async () => {
    msgs = (await run(() => api('/messages'))) || [];
    const typeLabel = { general: 'General enquiry', custom_trip: 'Custom trip request', assistant: 'Freeport AI chat' };
    document.getElementById('msgList').innerHTML = msgs.map((m) => `<div class="mod-item msg-item bg-white ${m.is_read ? '' : 'unread'}">
      <div class="d-flex justify-content-between flex-wrap gap-2"><div><strong>${esc(m.subject)}</strong> <span class="badge bg-light text-dark border">${typeLabel[m.type] || esc(m.type)}</span><br>
        <small>${esc(m.name)} · <a href="mailto:${esc(m.email)}">${esc(m.email)}</a>${m.phone ? ` · <a href="tel:${esc(m.phone)}">${esc(m.phone)}</a>` : ''}</small></div>
        <small class="text-muted">${fmt(m.created_at)}</small></div>
      <details class="mt-2" ${m.is_read ? '' : 'open'}><summary class="small text-muted">Message</summary><p class="mt-2 mb-2" style="white-space:pre-wrap">${esc(m.body)}</p></details>
      ${(m.replies || []).map((r) => `<div class="reply-item mb-2"><div class="small text-muted"><i class="bi bi-reply-fill me-1"></i>Replied by ${esc(r.by)} · ${fmt(r.at)}</div><div style="white-space:pre-wrap">${esc(r.body)}</div></div>`).join('')}
      <div class="d-flex gap-2 flex-wrap">
        <button class="btn btn-sm btn-terra" data-reply="${m.id}"><i class="bi bi-reply me-1"></i>Reply</button>
        ${m.phone ? `<a class="btn btn-sm btn-success" target="_blank" rel="noopener" href="https://wa.me/${String(m.phone).replace(/[^\d]/g, '').replace(/^0/, '256')}"><i class="bi bi-whatsapp me-1"></i>WhatsApp</a>` : ''}
        <button class="btn btn-sm btn-outline-secondary" data-read="${m.id}" data-val="${!m.is_read}">${m.is_read ? 'Mark unread' : 'Mark as read'}</button>
        <button class="btn btn-sm btn-outline-danger" data-msgdel="${m.id}"><i class="bi bi-trash"></i></button>
      </div></div>`).join('') || '<div class="panel text-center text-muted">No messages yet.</div>';
    refreshBadges();
  };
  document.getElementById('msgList').addEventListener('click', async (e) => {
    const rp = e.target.closest('[data-reply]');
    if (rp) {
      const m = msgs.find((x) => x.id === rp.dataset.reply);
      const f = document.getElementById('replyForm');
      f.reset();
      f.id.value = m.id;
      document.getElementById('replyTitle').textContent = `Reply: ${m.subject}`;
      document.getElementById('replyTo').innerHTML = `To <strong>${esc(m.name)}</strong> &lt;${esc(m.email)}&gt;`;
      document.getElementById('replyQuote').textContent = m.body;
      bootstrap.Modal.getOrCreateInstance('#replyModal').show();
      return;
    }
    const r = e.target.closest('[data-read]');
    const d = e.target.closest('[data-msgdel]');
    if (r) await run(() => api(`/messages/${r.dataset.read}/read`, { method: 'PATCH', body: { is_read: r.dataset.val === 'true' } }));
    else if (d && confirm('Delete this message?')) await run(() => api(`/messages/${d.dataset.msgdel}`, { method: 'DELETE' }), 'Message deleted.');
    else return;
    loaders.messages();
  });

  document.getElementById('replyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.checkValidity()) { f.classList.add('was-validated'); return; }
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    const r = await run(() => api(`/messages/${f.id.value}/reply`, { method: 'POST', body: { body: f.body.value } }), 'Reply sent by email.');
    btn.disabled = false;
    if (r) { bootstrap.Modal.getInstance('#replyModal').hide(); loaders.messages(); }
  });

  /* ---------- operators & staff ---------- */
  let people = [];
  let peopleStatus = 'pending';
  const statusPill = { pending: 'bg-warning text-dark', approved: 'bg-success', rejected: 'bg-secondary', suspended: 'bg-danger' };
  loaders.people = async () => {
    people = (await run(() => api('/users'))) || [];
    const list = people.filter((u) => !peopleStatus || (peopleStatus === 'other' ? ['rejected', 'suspended'].includes(u.status) : u.status === peopleStatus));
    document.getElementById('peopleList').innerHTML = list.map((u) => {
      const self = u.id === me.id;
      const actions = [];
      if (u.status !== 'approved') actions.push(`<button class="btn btn-sm btn-success" data-pstat="approved" data-id="${u.id}"><i class="bi bi-check-lg me-1"></i>Approve</button>`);
      if (u.status === 'pending') actions.push(`<button class="btn btn-sm btn-outline-secondary" data-pstat="rejected" data-id="${u.id}">Reject</button>`);
      if (u.status === 'approved' && !self) actions.push(`<button class="btn btn-sm btn-outline-danger" data-pstat="suspended" data-id="${u.id}">Suspend</button>`);
      if (u.status === 'approved') actions.push(`<div class="form-check form-switch d-inline-flex align-items-center gap-2 ms-1"><input class="form-check-input" type="checkbox" id="sos${u.id}" data-pshow="${u.id}" ${u.show_on_site ? 'checked' : ''}><label class="form-check-label small" for="sos${u.id}">Show on website</label></div>`);
      if (!self) actions.push(`<select class="form-select form-select-sm w-auto" data-prole="${u.id}" aria-label="Account type"><option value="operator" ${u.role === 'operator' ? 'selected' : ''}>Partner operator</option><option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Administrator</option></select>`);
      if (!self) actions.push(`<button class="btn btn-sm btn-link text-danger" data-pdel="${u.id}" aria-label="Delete account"><i class="bi bi-trash"></i></button>`);
      return `<div class="mod-item bg-white ${u.status === 'pending' ? 'pending' : u.status === 'approved' ? 'approved' : ''}">
        <div class="d-flex gap-3 flex-wrap">
          <div class="person-photo">${u.photo ? `<img src="${esc(u.photo)}" alt="">` : esc(initials(u.company || u.name))}</div>
          <div class="flex-grow-1" style="min-width:220px">
            <div class="d-flex flex-wrap gap-2 align-items-center"><strong>${esc(u.company || u.name)}</strong>
              <span class="badge ${statusPill[u.status] || 'bg-secondary'}">${esc(u.status)}</span>
              <span class="badge bg-light text-dark border">${u.role === 'admin' ? 'Administrator' : 'Partner operator'}</span>${self ? '<span class="badge bg-info text-dark">You</span>' : ''}</div>
            <div class="small">${u.company ? `${esc(u.name)} · ` : ''}<a href="mailto:${esc(u.email)}">${esc(u.email)}</a>${u.phone ? ` · ${esc(u.phone)}` : ''}${/^https?:\/\//.test(u.website || '') ? ` · <a href="${esc(u.website)}" target="_blank" rel="noopener nofollow">website</a>` : ''}</div>
            <div class="small text-muted">Joined ${fmtDay(u.created_at)}${u.role === 'operator' ? ` · ${u.tour_count} tour(s)` : ''}</div>
            ${u.bio ? `<p class="small mb-0 mt-2" style="white-space:pre-wrap">${esc(u.bio)}</p>` : ''}
          </div>
        </div>
        <div class="d-flex gap-2 flex-wrap align-items-center mt-3">${actions.join('')}</div>
      </div>`;
    }).join('') || `<div class="panel text-center text-muted">${peopleStatus === 'pending' ? 'No applications waiting. 🎉 Operators apply at <a href="/operators.html" target="_blank">/operators.html</a>.' : 'Nobody here.'}</div>`;
    refreshBadges();
  };
  document.getElementById('peopleFilter').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pstatus]');
    if (!b) return;
    peopleStatus = b.dataset.pstatus;
    document.querySelectorAll('#peopleFilter .btn').forEach((x) => x.classList.toggle('active', x === b));
    loaders.people();
  });
  const peopleList = document.getElementById('peopleList');
  peopleList.addEventListener('click', async (e) => {
    const st = e.target.closest('[data-pstat]');
    const del = e.target.closest('[data-pdel]');
    if (st) {
      const label = { approved: 'Approved. They have been emailed and can now log in.', rejected: 'Application rejected. They have been emailed.', suspended: 'Account suspended.' }[st.dataset.pstat];
      if (st.dataset.pstat === 'suspended' && !confirm('Suspend this account? They will be logged out straight away.')) return;
      await run(() => api(`/users/${st.dataset.id}`, { method: 'PATCH', body: { status: st.dataset.pstat } }), label);
      loaders.people();
    } else if (del && confirm('Delete this account permanently? Their tours will be hidden, not deleted.')) {
      await run(() => api(`/users/${del.dataset.pdel}`, { method: 'DELETE' }), 'Account deleted.');
      loaders.people();
    }
  });
  peopleList.addEventListener('change', async (e) => {
    const sh = e.target.closest('[data-pshow]');
    const rl = e.target.closest('[data-prole]');
    if (sh) await run(() => api(`/users/${sh.dataset.pshow}`, { method: 'PATCH', body: { show_on_site: sh.checked } }), sh.checked ? 'Now shown on the website.' : 'Hidden from the website.');
    if (rl && confirm(rl.value === 'admin' ? 'Give this person full administrator access?' : 'Change this person to a partner operator (own tours only)?')) {
      await run(() => api(`/users/${rl.dataset.prole}`, { method: 'PATCH', body: { role: rl.value } }), 'Account type changed.');
    }
    if (rl) loaders.people();
  });
  document.getElementById('addPerson').addEventListener('click', () => {
    const f = document.getElementById('personForm');
    f.reset();
    f.classList.remove('was-validated');
    bootstrap.Modal.getOrCreateInstance('#personModal').show();
  });
  document.getElementById('personForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.checkValidity()) { f.classList.add('was-validated'); return; }
    const body = Object.fromEntries(new FormData(f).entries());
    const r = await run(() => api('/users', { method: 'POST', body }), 'Account created. Share the email and temporary password with them.');
    if (r) { bootstrap.Modal.getInstance('#personModal').hide(); peopleStatus = 'approved'; document.querySelector('[data-pstatus="approved"]').click(); }
  });

  /* ---------- website images & text ---------- */
  const singles = {};
  function renderPick(el) {
    const key = el.dataset.key;
    el.innerHTML = `<img src="${esc(singles[key] || '')}" alt=""><span class="edit"><i class="bi bi-pencil"></i> Change</span><span class="cap">${esc(el.dataset.label)}</span><input type="file" accept="image/*" hidden>`;
  }
  document.querySelectorAll('.img-pick').forEach((el) => {
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', `Change ${el.dataset.label} picture`);
    el.addEventListener('click', (e) => { if (e.target.tagName !== 'INPUT') el.querySelector('input').click(); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.querySelector('input').click(); } });
    el.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      el.style.opacity = 0.5;
      const url = await run(() => uploadOne(file), `${el.dataset.label} picture uploaded. Press "Save website changes" to publish it.`);
      el.style.opacity = 1;
      if (url) { singles[el.dataset.key] = url; renderPick(el); }
    });
  });
  function faqRow(f = { q: '', a: '' }) {
    const div = document.createElement('div');
    div.className = 'faq-row border rounded-3 p-2 bg-white';
    div.innerHTML = `<div class="d-flex gap-2 mb-1"><input class="form-control form-control-sm fq fw-bold" placeholder="Question" maxlength="300" aria-label="Question">
      <button type="button" class="btn btn-sm btn-outline-secondary" data-faq-up aria-label="Move up"><i class="bi bi-arrow-up"></i></button>
      <button type="button" class="btn btn-sm btn-outline-danger" data-faq-del aria-label="Delete question"><i class="bi bi-trash"></i></button></div>
      <textarea class="form-control form-control-sm fa" rows="2" placeholder="Answer" maxlength="2000" aria-label="Answer"></textarea>`;
    div.querySelector('.fq').value = f.q;
    div.querySelector('.fa').value = f.a;
    return div;
  }
  function renderFaqs(list) {
    const box = document.getElementById('faqEditor');
    box.innerHTML = '';
    list.forEach((f) => box.appendChild(faqRow(f)));
  }
  document.getElementById('addFaq').addEventListener('click', () => {
    const row = faqRow();
    document.getElementById('faqEditor').appendChild(row);
    row.querySelector('.fq').focus();
  });
  document.getElementById('faqEditor').addEventListener('click', (e) => {
    const row = e.target.closest('.faq-row');
    if (e.target.closest('[data-faq-del]')) row.remove();
    if (e.target.closest('[data-faq-up]') && row.previousElementSibling) row.parentNode.insertBefore(row, row.previousElementSibling);
  });

  // Home page video
  let heroVideo = '';
  document.getElementById('changeVideo').addEventListener('click', () => document.getElementById('videoInput').click());
  document.getElementById('videoInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 80 * 1024 * 1024) { toast('That video is larger than 80 MB. Please use a shorter or smaller clip.', 'error'); return; }
    const status = document.getElementById('videoStatus');
    status.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Uploading video…';
    // With Supabase (e.g. on Vercel) the video goes straight from this browser to Supabase Storage.
    const r = await run(async () => {
      const how = await api('/upload-url', { method: 'POST', body: { type: file.type } });
      if (how.mode === 'direct') {
        const put = await fetch(how.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type, 'x-upsert': 'false', 'cache-control': 'max-age=31536000' }, body: file });
        if (!put.ok) throw new Error(`Video upload to storage failed (${put.status}). Check the Supabase bucket is public.`);
        return { url: how.publicUrl };
      }
      if (file.size > 4.4 * 1024 * 1024 && location.hostname.endsWith('vercel.app')) throw new Error('Videos over 4.5 MB need Supabase Storage on Vercel. See VERCEL.md.');
      const fd = new FormData();
      fd.append('video', file);
      return api('/upload-video', { method: 'POST', form: fd });
    }, 'Video uploaded. Press "Save website changes" to publish it.');
    if (r) { heroVideo = r.url; document.getElementById('videoPreview').src = r.url; status.textContent = file.name; document.getElementById('sVideoOn').checked = true; }
    else status.textContent = 'Upload failed';
  });

  // Team members (no login) shown on the About page
  const memberEditor = document.getElementById('memberEditor');
  function memberRow(m = {}) {
    const div = document.createElement('div');
    div.className = 'member-row border rounded-3 p-2 bg-white d-flex gap-2 align-items-start';
    div.dataset.photo = m.photo || '';
    div.innerHTML = `<div class="person-photo m-photo" role="button" tabindex="0" aria-label="Change photo"></div><input type="file" accept="image/*" hidden class="m-file">
      <div class="flex-grow-1 row g-1 m-0"><div class="col-sm-6 p-0 pe-sm-1"><input class="form-control form-control-sm mn" placeholder="Name" maxlength="100" aria-label="Name"></div>
        <div class="col-sm-6 p-0"><input class="form-control form-control-sm mr" placeholder="Role, e.g. Driver guide" maxlength="100" aria-label="Role"></div>
        <div class="col-12 p-0"><input class="form-control form-control-sm mb" placeholder="Short bio (optional)" maxlength="400" aria-label="Short bio"></div></div>
      <div class="btn-group-vertical btn-group-sm"><button type="button" class="btn btn-outline-secondary" data-m-up aria-label="Move up"><i class="bi bi-arrow-up"></i></button><button type="button" class="btn btn-outline-danger" data-m-del aria-label="Remove person"><i class="bi bi-trash"></i></button></div>`;
    div.querySelector('.mn').value = m.name || '';
    div.querySelector('.mr').value = m.role || '';
    div.querySelector('.mb').value = m.bio || '';
    renderMemberPhoto(div);
    return div;
  }
  function renderMemberPhoto(row) {
    row.querySelector('.m-photo').innerHTML = row.dataset.photo ? `<img src="${esc(row.dataset.photo)}" alt="">` : '<i class="bi bi-camera"></i>';
  }
  function renderMembers(list) { memberEditor.innerHTML = ''; list.forEach((m) => memberEditor.appendChild(memberRow(m))); }
  document.getElementById('addMember').addEventListener('click', () => { const r = memberRow(); memberEditor.appendChild(r); r.querySelector('.mn').focus(); });
  memberEditor.addEventListener('click', (e) => {
    const row = e.target.closest('.member-row');
    if (!row) return;
    if (e.target.closest('[data-m-del]')) row.remove();
    if (e.target.closest('[data-m-up]') && row.previousElementSibling) memberEditor.insertBefore(row, row.previousElementSibling);
    if (e.target.closest('.m-photo')) row.querySelector('.m-file').click();
  });
  memberEditor.addEventListener('change', async (e) => {
    if (!e.target.classList.contains('m-file')) return;
    const row = e.target.closest('.member-row');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const url = await run(() => uploadOne(file), 'Photo uploaded. Press "Save website changes" to publish it.');
    if (url) { row.dataset.photo = url; renderMemberPhoto(row); }
  });

  loaders.site = async () => {
    const s = await run(() => api('/settings/site'));
    if (!s) return;
    const f = document.getElementById('siteForm');
    ['hero_eyebrow', 'hero_title', 'hero_subtitle', 'cta_title', 'cta_text', 'deal_note', 'deposit_percent', 'bank_name', 'bank_branch', 'bank_swift', 'bank_account_name', 'bank_account_number', 'mobile_money', 'card_payment_url', 'payment_notes', 'terms_text'].forEach((k) => { f[k].value = s[k] || ''; });
    renderFaqs(s.faqs || []);
    renderMembers(s.team_members || []);
    heroVideo = s.hero_video || '';
    document.getElementById('sVideoOn').checked = s.hero_video_on !== false;
    const vp = document.getElementById('videoPreview');
    vp.src = heroVideo;
    vp.poster = s.hero_video_poster || '';
    document.getElementById('videoStatus').textContent = heroVideo ? heroVideo.split('/').pop() : 'No video yet';
    images.hero = [...(s.hero_images || [])];
    coverIdx.hero = 0;
    renderImages('hero');
    document.querySelectorAll('.img-pick').forEach((el) => { singles[el.dataset.key] = s[el.dataset.key]; renderPick(el); });
  };
  document.getElementById('siteForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const body = { hero_images: orderedImages('hero'), ...singles };
    ['hero_eyebrow', 'hero_title', 'hero_subtitle', 'cta_title', 'cta_text', 'deal_note', 'deposit_percent', 'bank_name', 'bank_branch', 'bank_swift', 'bank_account_name', 'bank_account_number', 'mobile_money', 'card_payment_url', 'payment_notes', 'terms_text'].forEach((k) => { body[k] = f[k].value; });
    body.faqs = [...document.querySelectorAll('#faqEditor .faq-row')].map((r) => ({ q: r.querySelector('.fq').value, a: r.querySelector('.fa').value }));
    body.team_members = [...document.querySelectorAll('#memberEditor .member-row')].map((r) => ({ name: r.querySelector('.mn').value, role: r.querySelector('.mr').value, bio: r.querySelector('.mb').value, photo: r.dataset.photo || '' }));
    body.hero_video = heroVideo;
    body.hero_video_on = document.getElementById('sVideoOn').checked;
    const r = await run(() => api('/settings/site', { method: 'PUT', body }), 'Website updated! Refresh the website to see the changes.');
    if (r) loaders.site();
  });

  /* ---------- email settings ---------- */
  function showEmailFields() {
    const p = document.getElementById('eProvider').value;
    document.querySelectorAll('.smtp-only').forEach((el) => el.classList.toggle('d-none', p !== 'smtp'));
    document.querySelectorAll('.mail-user').forEach((el) => el.classList.toggle('d-none', p === 'resend'));
    document.querySelectorAll('.resend-only').forEach((el) => el.classList.toggle('d-none', p !== 'resend'));
    document.getElementById('passLabel').textContent = p === 'gmail' ? 'Gmail App Password' : 'Password';
  }
  document.getElementById('eProvider').addEventListener('change', showEmailFields);
  function renderEmailStatus(st, cfg) {
    const box = document.getElementById('emailStatus');
    if (st.mode === 'console') {
      box.innerHTML = `<div class="alert alert-danger mb-0"><i class="bi bi-envelope-x me-2"></i><strong>Emails are not being sent yet.</strong> Clients won't get booking confirmations until you fill this in and press Save.${cfg?.secret_lost ? '<br>The saved password could not be read (the server secret changed). Please type it again.' : ''}</div>`;
    } else if (st.lastError) {
      box.innerHTML = `<div class="alert alert-warning mb-0"><i class="bi bi-exclamation-triangle me-2"></i><strong>Last email failed</strong> (${fmt(st.lastErrorAt)}): ${esc(st.lastError)}</div>`;
    } else {
      box.innerHTML = `<div class="alert alert-success mb-0"><i class="bi bi-check-circle me-2"></i>Emails are sent from <strong>${esc(st.from)}</strong>.${st.lastSentAt ? ` Last sent ${fmt(st.lastSentAt)}.` : ' Press "Send test email" to check it works.'}</div>`;
    }
  }
  loaders.email = async () => {
    const cfg = await run(() => api('/settings/email'));
    if (!cfg) return;
    const f = document.getElementById('emailForm');
    f.provider.value = cfg.provider === 'none' ? 'gmail' : (cfg.provider === 'smtp' && cfg.host === 'smtp.gmail.com' ? 'gmail' : cfg.provider);
    f.host.value = cfg.host || '';
    f.port.value = cfg.port || 465;
    f.secure.checked = cfg.secure !== false;
    f.user.value = cfg.user || me.email || '';
    f.from.value = cfg.from && !cfg.from.includes('<') ? cfg.from : '';
    f.from_name.value = cfg.from_name || 'Freeport Safaris';
    f.footer_note.value = cfg.footer_note || '';
    f.pass.value = '';
    f.resend_key.value = '';
    document.getElementById('passHint').textContent = cfg.has_pass ? 'A password is saved. Leave blank to keep it.' : 'Not saved yet.';
    document.getElementById('resendHint').textContent = cfg.has_resend_key ? 'A key is saved. Leave blank to keep it.' : '';
    document.getElementById('testTo').value = me.email || '';
    document.getElementById('alertEmails').textContent = (cfg.admin_emails || []).join(', ');
    showEmailFields();
    renderEmailStatus(cfg.status, cfg);
  };
  document.getElementById('emailForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const body = { provider: f.provider.value, host: f.host.value, port: f.port.value, secure: f.secure.checked, user: f.user.value, pass: f.pass.value, resend_key: f.resend_key.value, from: f.from.value, from_name: f.from_name.value, footer_note: f.footer_note.value };
    if (body.provider !== 'resend' && (!body.user || (!body.pass && document.getElementById('passHint').textContent.startsWith('Not')))) {
      toast('Enter the email address and its App Password.', 'error');
      return;
    }
    const r = await run(() => api('/settings/email', { method: 'PUT', body }), 'Email settings saved. Now press "Send test email".');
    if (r) { await loaders.email(); refreshBadges(); }
  });
  async function showPreview() {
    const type = document.getElementById('previewType').value;
    const r = await run(() => api(`/email-preview/${type}`));
    if (!r) return;
    document.getElementById('previewSubject').textContent = `Subject: ${r.subject}`;
    document.getElementById('previewFrame').srcdoc = r.html;
  }
  document.getElementById('previewEmail').addEventListener('click', async () => {
    bootstrap.Modal.getOrCreateInstance('#emailPreviewModal').show();
    showPreview();
  });
  document.getElementById('previewType').addEventListener('change', showPreview);

  document.getElementById('sendTest').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Sending…';
    try {
      const r = await api('/settings/email/test', { method: 'POST', body: { to: document.getElementById('testTo').value } });
      toast(r.message);
    } catch (err) { toast(err.message, 'error'); }
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-send me-1"></i>Send test email';
    const cfg = await api('/settings/email').catch(() => null);
    if (cfg) renderEmailStatus(cfg.status, cfg);
    refreshBadges();
  });

  /* ---------- my profile ---------- */
  let profilePhoto = '';
  function renderProfilePhoto() {
    document.getElementById('profilePhoto').innerHTML = profilePhoto ? `<img src="${esc(profilePhoto)}" alt="My photo">` : esc(initials(me.name));
  }
  loaders.account = async () => {
    const r = await run(() => api('/me'));
    if (r) { me = r.user; localStorage.setItem('fs-admin', JSON.stringify(me)); applyRole(); }
    const f = document.getElementById('profileForm');
    ['name', 'title', 'company', 'phone', 'website', 'bio'].forEach((k) => { f[k].value = me[k] || ''; });
    f.show_on_site.checked = !!me.show_on_site;
    document.getElementById('prShowLabel').textContent = isAdmin() ? 'Show me in "Meet the team" on the website' : 'Show my company in "Partner operators" on the website';
    profilePhoto = me.photo || '';
    renderProfilePhoto();
  };
  const photoInput = document.getElementById('photoInput');
  ['changePhoto', 'profilePhoto'].forEach((id) => document.getElementById(id).addEventListener('click', () => photoInput.click()));
  document.getElementById('profilePhoto').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); photoInput.click(); } });
  photoInput.addEventListener('change', async () => {
    const file = photoInput.files?.[0];
    photoInput.value = '';
    if (!file) return;
    const url = await run(() => uploadOne(file), 'Photo uploaded. Press "Save profile" to keep it.');
    if (url) { profilePhoto = url; renderProfilePhoto(); }
  });
  document.getElementById('removePhoto').addEventListener('click', () => { profilePhoto = ''; renderProfilePhoto(); });
  document.getElementById('profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.checkValidity()) { f.classList.add('was-validated'); return; }
    const body = { photo: profilePhoto, show_on_site: f.show_on_site.checked };
    ['name', 'title', 'company', 'phone', 'website', 'bio'].forEach((k) => { body[k] = f[k].value; });
    const r = await run(() => api('/profile', { method: 'PUT', body }), 'Profile saved.');
    if (r) { me = r.user; localStorage.setItem('fs-admin', JSON.stringify(me)); applyRole(); }
  });

  document.getElementById('pwForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.checkValidity()) { f.classList.add('was-validated'); return; }
    const r = await run(() => api('/password', { method: 'POST', body: { current: f.current.value, next: f.next.value } }), 'Password updated.');
    if (r) f.reset();
  });

  // Check for new bookings and messages every minute, and refresh the open list.
  let lastUnread = null;
  setInterval(async () => {
    if (document.hidden) return;
    const s = await refreshBadges();
    if (!s) return;
    const tab = (location.hash || '#overview').slice(1);
    if (lastUnread !== null && s.unread > lastUnread) toast(`You have ${s.unread - lastUnread} new message(s).`);
    lastUnread = s.unread;
    if (['overview', 'messages', 'bookings'].includes(tab) && !document.querySelector('.modal.show')) loaders[tab]?.();
  }, 60000);

  // Refresh my account details (role, photo) from the server before showing the first page.
  api('/me').then((r) => { me = r.user; localStorage.setItem('fs-admin', JSON.stringify(me)); applyRole(); showTab(); }).catch(() => {});

  showTab();
  refreshBadges();
})();
