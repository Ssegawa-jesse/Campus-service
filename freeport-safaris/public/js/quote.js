/* Request a quote: compiles the trip details into one message for the team. */
(() => {
  const form = document.getElementById('quoteForm');
  const pre = FS.qs('destination');
  document.getElementById('qDest').innerHTML = FS.COUNTRIES.map((c) => `<label class="form-check-label"><input class="form-check-input me-1" type="checkbox" value="${c}" ${c === pre ? 'checked' : ''}>${c}</label>`).join('');
  document.getElementById('qDate').min = FS.today();
  const tour = FS.qs('tour');
  if (tour) document.getElementById('qMsg').value = `I'm interested in: ${tour}\n\n`;
  const checked = (id) => [...document.querySelectorAll(`#${id} input:checked`)].map((i) => i.value).join(', ') || 'Not specified';
  const val = (id) => document.getElementById(id).value || 'Not specified';
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = [
      `Country of residence: ${val('qCountry')}`,
      `Destinations: ${checked('qDest')}`,
      `Interests: ${checked('qInterests')}`,
      `Arrival date: ${val('qDate')}`,
      `Days: ${val('qDays')}`,
      `Travellers: ${val('qAdults')} adult(s), ${val('qKids')} child(ren)`,
      `Accommodation: ${val('qStyle')}`,
      `Budget per person: USD ${val('qBudget')}`,
      `Occasion: ${val('qOccasion')}`,
      `Heard about us: ${val('qHeard')}`,
      '',
      form.body.value,
    ].join('\n');
    const data = await FS.submitForm(form, '/api/messages', { type: 'custom_trip', subject: `Quote request: ${checked('qDest')} - ${val('qDays')} days`, body });
    if (!data) return;
    form.classList.add('d-none');
    document.getElementById('quoteOk').classList.remove('d-none');
    window.scrollTo({ top: document.getElementById('quoteOk').offsetTop - 120, behavior: 'smooth' });
  });
})();
