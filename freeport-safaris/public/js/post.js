/* Single blog post with gallery, comments and related posts */
(() => {
  const { api, esc, fmtDate, qs, submitForm, toast } = window.FS;
  const slug = qs('slug');

  async function load() {
    if (!slug) { location.href = '/blog.html'; return; }
    let p;
    try { p = await api(`/api/posts/${encodeURIComponent(slug)}`); } catch (e) {
      document.getElementById('postTitle').textContent = 'Story not found';
      document.getElementById('postBody').innerHTML = `<p>${esc(e.message)}. <a href="/blog.html">Back to the blog</a></p>`;
      document.getElementById('commentsTitle').parentElement.classList.add('d-none');
      return;
    }
    document.title = `${p.title} | Freeport Safaris Blog`;
    document.querySelector('meta[name=description]').setAttribute('content', p.excerpt);
    document.getElementById('postHero').dataset.locked = '1';
    document.getElementById('postHero').style.backgroundImage = `url('${p.cover_image.replace(/'/g, '%27')}')`;
    document.getElementById('crumbTitle').textContent = p.title;
    document.getElementById('postCat').textContent = p.category;
    document.getElementById('postTitle').textContent = p.title;
    document.getElementById('postMeta').innerHTML = `<i class="bi bi-person me-1"></i>${esc(p.author)} · <i class="bi bi-calendar3 me-1"></i>${fmtDate(p.published_at)}`;
    const cover = document.getElementById('postCover');
    cover.src = p.cover_image; cover.alt = p.title; cover.classList.remove('d-none');
    // Story text: blank line = new paragraph, "## " = heading, ![caption](photo) = photo, **bold**.
    const inline = new Set();
    const safeUrl = (u) => (/^(https?:\/\/|\/)/.test(u) ? u : '');
    const fmt = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
    document.getElementById('postBody').innerHTML = p.content.split(/\n\s*\n/).map((block) => {
      const b = block.trim();
      const img = b.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
      if (img && safeUrl(img[2])) { inline.add(img[2]); return `<figure><img src="${esc(img[2])}" alt="${esc(img[1])}" loading="lazy">${img[1] ? `<figcaption>${esc(img[1])}</figcaption>` : ''}</figure>`; }
      if (b.startsWith('## ')) return `<h2>${esc(b.slice(3))}</h2>`;
      return `<p>${fmt(b)}</p>`;
    }).join('');
    const extra = (p.images || []).filter((i) => i !== p.cover_image && !inline.has(i));
    document.getElementById('postGallery').innerHTML = extra.map((src) => `<div class="col-6 col-md-4"><a href="${esc(src)}" target="_blank" rel="noopener"><img src="${esc(src)}" alt="Photo from ${esc(p.title)}" loading="lazy"></a></div>`).join('');

    const url = location.href;
    document.getElementById('shareWa').href = `https://wa.me/?text=${encodeURIComponent(`${p.title} ${url}`)}`;
    document.getElementById('shareFb').href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
    document.getElementById('shareCopy').onclick = () => navigator.clipboard?.writeText(url).then(() => toast('Link copied!'));

    document.getElementById('commentList').innerHTML = p.comments.length
      ? p.comments.map((c) => `<div class="comment"><div class="d-flex justify-content-between"><strong>${esc(c.name)}</strong><small class="text-muted">${fmtDate(c.created_at)}</small></div><p class="mb-0 mt-1" style="white-space:pre-wrap">${esc(c.body)}</p></div>`).join('')
      : '<p class="text-muted">No comments yet. Be the first to share your thoughts!</p>';
    document.getElementById('commentsTitle').textContent = `Comments (${p.comments.length})`;

    document.getElementById('related').innerHTML = p.related.map((r) => `<div class="col-md-4"><article class="card post-card">
      <a href="/post.html?slug=${encodeURIComponent(r.slug)}"><img src="${esc(r.cover_image)}" alt="${esc(r.title)}" loading="lazy"></a>
      <div class="card-body"><h3 class="card-title h6"><a href="/post.html?slug=${encodeURIComponent(r.slug)}">${esc(r.title)}</a></h3><small class="text-muted">${fmtDate(r.published_at)}</small></div></article></div>`).join('');
  }

  document.getElementById('commentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = await submitForm(e.target, `/api/posts/${encodeURIComponent(slug)}/comments`);
    if (data) toast(data.message || 'Thank you! Your comment is awaiting approval.');
  });

  load();
})();
