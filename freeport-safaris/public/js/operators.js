/* Partner operator application */
(() => {
  const form = document.getElementById('opForm');
  const pw2 = document.getElementById('opPw2');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    pw2.setCustomValidity(pw2.value && pw2.value !== form.password.value ? 'mismatch' : '');
    const data = await FS.submitForm(form, '/api/operators/apply');
    if (!data) return;
    form.classList.add('d-none');
    const ok = document.getElementById('opSuccess');
    ok.textContent = data.message;
    ok.classList.remove('d-none');
  });
})();
