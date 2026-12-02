/* Freeport Safaris admin dashboard */
(() => {
  'use strict';
  const token = localStorage.getItem('fs-admin-token');
  const me = JSON.parse(localStorage.getItem('fs-admin') || '{}');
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

  document.getElementById('whoami').innerHTML = `Signed in as <strong>${esc(me.name || me.email || 'admin')}</strong>${me.role ? ` · ${esc(me.role)}` : ''}`;
  document.getElementById('logout').addEventListener('click', (e) => { e.preventDefault(); logout(); });
  document.getElementById('burger').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));

  /* ---------- tabs ---------- */
  const titles = { overview: 'Overview', bookings: 'Bookings manager', tours: 'Tour package manager', blog: 'Daily blog & photo uploader', moderation: 'Comments & reviews moderation', messages: 'Messages inbox', account: 'Account' };
  const loaders = {};
  function showTab() {
    const tab = (location.hash || '#overview').slice(1);
    const key = titles[tab] ? tab : 'overview';
    document.querySelectorAll('[data-section]').forEach((s) => s.classList.toggle('d-none', s.dataset.section !== key));
    document.querySelectorAll('[data-tab]').forEach((a) => a.classList.toggle('active', a.dataset.tab === key));
    document.getElementById('tabTitle').textContent = titles[key];
    document.getElementById('sidebar').classList.remove('open');
    loaders[key]?.();
  }
  window.addEventListener('hashchange', showTab);

  async function refreshBadges() {
    const s = await run(() => api('/stats'));
    if (!s) return null;
    const set = (id, n) => { document.getElementById(id).textContent = n || ''; };
    set('bBookings', s.pendingBookings);
    set('bModeration', s.pendingComments + s.pendingReviews);
    set('bMessages', s.unread);
    set('cPending', s.pendingComments);
    set('rPending', s.pendingReviews);
    return s;
  }

  const statusBadge = (s) => `<span class="badge rounded-pill status-${esc(s)}">${esc(s)}</span>`;

  /* ---------- overview ---------- */
  loaders.overview = async () => {
    const s = await refreshBadges();
    if (s) {
      const card = (n, l, icon, href) => `<div class="col-6 col-xl-3"><a href="${href}" class="text-decoration-none"><div class="stat-card"><i class="bi ${icon} text-terra fs-4"></i><div class="num mt-2">${n}</div><div class="lbl">${l}</div></div></a></div>`;
      document.getElementById('stats').innerHTML = card(s.pendingBookings, 'Pending bookings', 'bi-hourglass-split', '#bookings') + card(s.bookings, 'Total bookings', 'bi-calendar-check', '#bookings') +
        card(s.pendingComments + s.pendingReviews, 'Awaiting approval', 'bi-chat-square-heart', '#moderation') + card(s.unread, 'Unread messages', 'bi-envelope', '#messages');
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
      <td class="text-end text-nowrap">
        <div class="btn-group btn-group-sm" role="group" aria-label="Set status">
          <button class="btn btn-outline-warning" data-bstatus="Pending" data-id="${b.id}" ${b.status === 'Pending' ? 'disabled' : ''}>Pending</button>
          <button class="btn btn-outline-success" data-bstatus="Confirmed" data-id="${b.id}" ${b.status === 'Confirmed' ? 'disabled' : ''}>Confirm</button>
          <button class="btn btn-outline-danger" data-bstatus="Cancelled" data-id="${b.id}" ${b.status === 'Cancelled' ? 'disabled' : ''}>Cancel</button>
        </div>
        <button class="btn btn-sm btn-link text-danger" data-bdelete="${b.id}" aria-label="Delete booking"><i class="bi bi-trash"></i></button>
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
  const images = { tour: [], post: [] };
  const coverIdx = { tour: 0, post: 0 };
  function renderImages(kind) {
    const box = document.getElementById(kind === 'tour' ? 'tourImages' : 'postImages');
    box.innerHTML = images[kind].map((src, i) => `<div class="item ${i === coverIdx[kind] ? 'cover' : ''}">
      <img src="${esc(src)}" alt="Photo ${i + 1}">
      <button type="button" class="btn btn-danger" data-remove="${i}" aria-label="Remove photo">&times;</button>
      ${i === coverIdx[kind] ? '<span class="badge bg-warning text-dark cover-tag">Cover</span>' : `<button type="button" class="btn btn-light cover-tag badge text-dark border" data-cover="${i}" style="position:absolute;width:auto;height:auto;top:auto;right:auto;border-radius:4px">★ Cover</button>`}
    </div>`).join('');
    box.onclick = (e) => {
      const r = e.target.closest('[data-remove]');
      const c = e.target.closest('[data-cover]');
      if (r) { const i = Number(r.dataset.remove); images[kind].splice(i, 1); if (coverIdx[kind] >= images[kind].length || coverIdx[kind] === i) coverIdx[kind] = 0; else if (i < coverIdx[kind]) coverIdx[kind] -= 1; }
      if (c) coverIdx[kind] = Number(c.dataset.cover);
      renderImages(kind);
    };
  }
  async function uploadFiles(kind, files) {
    const list = [...files].filter((f) => f.type.startsWith('image/'));
    if (!list.length) return;
    const zone = document.querySelector(`.dropzone[data-target=${kind}]`);
    zone.insertAdjacentHTML('afterbegin', `<div class="uploading"><span class="spinner-border spinner-border-sm me-2"></span>Uploading ${list.length} photo(s)…</div>`);
    try {
      for (let i = 0; i < list.length; i += 6) {
        const fd = new FormData();
        list.slice(i, i + 6).forEach((f) => fd.append('images', f));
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
  const orderedImages = (kind) => {
    const list = images[kind].slice();
    if (coverIdx[kind] > 0 && coverIdx[kind] < list.length) list.unshift(list.splice(coverIdx[kind], 1)[0]);
    return list;
  };

  /* ---------- tours ---------- */
  let tours = [];
  const tourModal = () => bootstrap.Modal.getOrCreateInstance('#tourModal');
  loaders.tours = async () => {
    tours = (await run(() => api('/tours'))) || [];
    document.getElementById('tourRows').innerHTML = tours.map((t) => `<tr>
      <td><img class="thumb" src="${esc(t.cover_image)}" alt=""></td>
      <td><strong>${esc(t.title)}</strong>${t.featured ? ' <span class="badge bg-warning text-dark">Featured</span>' : ''}<br><small class="text-muted">${esc(t.destination)} · ${esc(t.category)}</small></td>
      <td>${esc(t.country)}</td><td>${t.duration_days}</td><td>${money(t.price_usd)}</td>
      <td>${t.active ? '<span class="badge bg-success">Published</span>' : '<span class="badge bg-secondary">Hidden</span>'}</td>
      <td class="text-end text-nowrap"><a class="btn btn-sm btn-link" href="/tours.html?tour=${encodeURIComponent(t.slug)}" target="_blank" rel="noopener" aria-label="View"><i class="bi bi-eye"></i></a>
        <button class="btn btn-sm btn-outline-green" data-tedit="${t.id}">Edit</button>
        <button class="btn btn-sm btn-link text-danger" data-tdelete="${t.id}" aria-label="Delete tour"><i class="bi bi-trash"></i></button></td></tr>`).join('') || '<tr><td colspan="7" class="text-center text-muted py-4">No tours yet.</td></tr>';
  };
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
      f.itinerary.value = (t.itinerary || []).map((d) => `${d.title} :: ${d.details}`).join('\n');
      f.featured.checked = !!t.featured;
      f.active.checked = t.active !== false;
    }
    images.tour = t ? [...new Set([t.cover_image, ...(t.gallery || [])].filter(Boolean))] : [];
    coverIdx.tour = 0;
    renderImages('tour');
    tourModal().show();
  }
  document.getElementById('tourRows').addEventListener('click', async (e) => {
    const ed = e.target.closest('[data-tedit]');
    if (ed) openTour(tours.find((t) => t.id === ed.dataset.tedit));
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
      highlights: f.highlights.value, itinerary: f.itinerary.value, includes: f.includes.value, excludes: f.excludes.value,
      cover_image: imgs[0] || '', gallery: imgs, featured: f.featured.checked, active: f.active.checked,
    };
    const id = f.id.value;
    const r = await run(() => api(id ? `/tours/${id}` : '/tours', { method: id ? 'PUT' : 'POST', body }), 'Tour saved.');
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
  loaders.moderation = async () => {
    refreshBadges();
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
  document.getElementById('modList').addEventListener('click', async (e) => {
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
  loaders.messages = async () => {
    const msgs = (await run(() => api('/messages'))) || [];
    const typeLabel = { general: 'General enquiry', custom_trip: 'Custom trip request', assistant: 'Freeport AI chat' };
    document.getElementById('msgList').innerHTML = msgs.map((m) => `<div class="mod-item msg-item bg-white ${m.is_read ? '' : 'unread'}">
      <div class="d-flex justify-content-between flex-wrap gap-2"><div><strong>${esc(m.subject)}</strong> <span class="badge bg-light text-dark border">${typeLabel[m.type] || esc(m.type)}</span><br>
        <small>${esc(m.name)} · <a href="mailto:${esc(m.email)}">${esc(m.email)}</a>${m.phone ? ` · <a href="tel:${esc(m.phone)}">${esc(m.phone)}</a>` : ''}</small></div>
        <small class="text-muted">${fmt(m.created_at)}</small></div>
      <details class="mt-2" ${m.is_read ? '' : 'open'}><summary class="small text-muted">Message</summary><p class="mt-2 mb-2" style="white-space:pre-wrap">${esc(m.body)}</p></details>
      <div class="d-flex gap-2 flex-wrap">
        <a class="btn btn-sm btn-terra" href="mailto:${esc(m.email)}?subject=${encodeURIComponent('Re: ' + m.subject)}"><i class="bi bi-reply me-1"></i>Reply by email</a>
        ${m.phone ? `<a class="btn btn-sm btn-success" target="_blank" rel="noopener" href="https://wa.me/${String(m.phone).replace(/[^\d]/g, '').replace(/^0/, '256')}"><i class="bi bi-whatsapp me-1"></i>WhatsApp</a>` : ''}
        <button class="btn btn-sm btn-outline-secondary" data-read="${m.id}" data-val="${!m.is_read}">${m.is_read ? 'Mark unread' : 'Mark as read'}</button>
        <button class="btn btn-sm btn-outline-danger" data-msgdel="${m.id}"><i class="bi bi-trash"></i></button>
      </div></div>`).join('') || '<div class="panel text-center text-muted">No messages yet.</div>';
    refreshBadges();
  };
  document.getElementById('msgList').addEventListener('click', async (e) => {
    const r = e.target.closest('[data-read]');
    const d = e.target.closest('[data-msgdel]');
    if (r) await run(() => api(`/messages/${r.dataset.read}/read`, { method: 'PATCH', body: { is_read: r.dataset.val === 'true' } }));
    else if (d && confirm('Delete this message?')) await run(() => api(`/messages/${d.dataset.msgdel}`, { method: 'DELETE' }), 'Message deleted.');
    else return;
    loaders.messages();
  });

  /* ---------- account ---------- */
  document.getElementById('pwForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.checkValidity()) { f.classList.add('was-validated'); return; }
    const r = await run(() => api('/password', { method: 'POST', body: { current: f.current.value, next: f.next.value } }), 'Password updated.');
    if (r) f.reset();
  });

  showTab();
  refreshBadges();
})();
