/* Blog listing: featured latest post + magazine grid, category pills and search */
(() => {
  const { api, esc, fmtDate } = window.FS;
  let posts = [];
  let category = '';
  let search = '';

  const link = (p) => `/post.html?slug=${encodeURIComponent(p.slug)}`;
  const meta = (p) => `<span class="meta"><i class="bi bi-calendar3 me-1"></i>${fmtDate(p.published_at)} · <i class="bi bi-chat me-1"></i>${p.comment_count} comment${p.comment_count === 1 ? '' : 's'}</span>`;

  function render() {
    const needle = search.toLowerCase();
    const list = posts.filter((p) => (!category || p.category === category) && (!needle || `${p.title} ${p.excerpt}`.toLowerCase().includes(needle)));
    const [first, ...rest] = list;
    document.getElementById('featuredPost').innerHTML = first ? `<article class="post-featured row g-0">
      <div class="col-lg-7"><a href="${link(first)}"><img src="${esc(first.cover_image)}" alt="${esc(first.title)}"></a></div>
      <div class="col-lg-5 p-4 p-lg-5 d-flex flex-column justify-content-center">
        <span class="category-pill mb-3 align-self-start">${esc(first.category)}</span>
        <h2 class="h2"><a class="text-reset text-decoration-none" href="${link(first)}">${esc(first.title)}</a></h2>
        <p class="text-muted">${esc(first.excerpt)}</p>
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">${meta(first)}<a class="btn btn-terra" href="${link(first)}">Read story</a></div>
      </div></article>` : '<div class="empty-state"><i class="bi bi-journal-text"></i><p class="mt-2">No posts found.</p></div>';
    document.getElementById('postGrid').innerHTML = rest.map((p) => `<div class="col-md-6 col-lg-4"><article class="card post-card">
      <a href="${link(p)}"><img src="${esc(p.cover_image)}" alt="${esc(p.title)}" loading="lazy"></a>
      <div class="card-body p-4"><span class="category-pill mb-2">${esc(p.category)}</span>
        <h3 class="card-title h5 mt-2"><a href="${link(p)}">${esc(p.title)}</a></h3>
        <p class="text-muted small">${esc(p.excerpt)}</p>${meta(p)}</div></article></div>`).join('');
  }

  function renderPills() {
    const cats = [...new Set(posts.map((p) => p.category))];
    const box = document.getElementById('catPills');
    box.innerHTML = ['', ...cats].map((c) => `<a href="#" class="category-pill ${c === category ? 'active' : ''}" data-cat="${esc(c)}">${c ? esc(c) : 'All posts'}</a>`).join('');
    box.onclick = (e) => {
      const a = e.target.closest('[data-cat]');
      if (!a) return;
      e.preventDefault();
      category = a.dataset.cat;
      renderPills();
      render();
    };
  }

  document.getElementById('blogSearch').addEventListener('submit', (e) => { e.preventDefault(); search = document.getElementById('bq').value.trim(); render(); });
  document.getElementById('bq').addEventListener('input', (e) => { search = e.target.value.trim(); render(); });

  api('/api/posts').then((data) => {
    posts = data;
    category = FS.qs('category') || '';
    renderPills();
    render();
  }).catch((e) => { document.getElementById('postGrid').innerHTML = `<div class="empty-state"><p>${esc(e.message)}</p></div>`; });
})();
