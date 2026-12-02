/* Contact page: general enquiry and custom trip request */
(() => {
  const { submitForm } = window.FS;
  const form = document.getElementById('contactForm');
  const tripOnly = form.querySelector('.trip-only');
  let type = FS.qs('type') === 'custom_trip' ? 'custom_trip' : 'general';

  const setType = (t) => {
    type = t;
    form.type.value = t;
    document.querySelectorAll('[data-type]').forEach((b) => { const on = b.dataset.type === t; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
    tripOnly.classList.toggle('d-none', t !== 'custom_trip');
    document.getElementById('bodyLabel').textContent = t === 'custom_trip' ? 'Tell us about your dream trip *' : 'Message *';
  };
  document.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => setType(b.dataset.type)));
  setType(type);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const extra = {};
    if (type === 'custom_trip') {
      const interests = [...document.querySelectorAll('#tpInterests input:checked')].map((i) => i.value).join(', ') || 'Not specified';
      extra.body = `Travel month: ${document.getElementById('tpWhen').value || 'Flexible'}\nDays: ${document.getElementById('tpDays').value}\nTravellers: ${document.getElementById('tpPeople').value}\nBudget: ${document.getElementById('tpBudget').value}\nInterests: ${interests}\n\n${form.body.value}`;
    }
    const data = await submitForm(form, '/api/messages', extra);
    if (!data) return;
    setType(type);
    const ok = document.getElementById('contactSuccess');
    ok.textContent = data.message;
    ok.classList.remove('d-none');
    ok.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
})();
