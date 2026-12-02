/* Full photo gallery with lightbox (also used by the home page) */
(() => {
  const { api, esc } = window.FS;
  let photos = [];
  let current = 0;
  const show = (i) => {
    current = (i + photos.length) % photos.length;
    const p = photos[current];
    const img = document.getElementById('lightboxImg');
    img.src = p.src;
    img.alt = p.caption;
    document.getElementById('lightboxCaption').textContent = p.caption;
    document.getElementById('lightboxLink').href = p.link;
  };
  window.FSGallery = async (limit) => {
    const grid = document.getElementById('galleryGrid');
    try {
      photos = await api(`/api/gallery?limit=${limit}`);
      grid.innerHTML = photos.map((p, i) => `<a href="${esc(p.src)}" data-idx="${i}"><img src="${esc(p.src)}" alt="${esc(p.caption)}" loading="lazy"><span>${esc(p.caption)}</span></a>`).join('');
    } catch { grid.innerHTML = ''; }
    grid.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-idx]');
      if (!a) return;
      e.preventDefault();
      show(Number(a.dataset.idx));
      bootstrap.Modal.getOrCreateInstance('#lightbox').show();
    });
    document.getElementById('lbPrev').onclick = () => show(current - 1);
    document.getElementById('lbNext').onclick = () => show(current + 1);
    document.getElementById('lightbox').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') show(current - 1);
      if (e.key === 'ArrowRight') show(current + 1);
    });
  };
  if (document.body.dataset.page === 'gallery') window.FSGallery(60);
})();
