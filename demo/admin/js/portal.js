(function () {
'use strict';
const $ = s => document.querySelector(s), params = new URLSearchParams(location.search);
const dest = () => AstexAuth.safeNext(params.get('next')) || '../index.html';
if (AstexAuth.active()) location.replace(dest());
AstexAuth.ensureSeed();
$('#toggle').addEventListener('click', e => { const p = $('#password'), show = p.type === 'password'; p.type = show ? 'text' : 'password'; e.target.textContent = show ? 'Скрий паролата' : 'Покажи паролата'; e.target.setAttribute('aria-pressed', show); });
$('#login').addEventListener('submit', async e => {
  e.preventDefault();
  const err = $('#error'), btn = $('#submit'), email = $('#email'), pw = $('#password');
  err.textContent = '';
  if (!email.value.trim() || !pw.value || !/^\S+@\S+\.\S+$/.test(email.value.trim())) { err.textContent = AstexAuth.MSG.empty; (!email.value.trim() || !/^\S+@\S+\.\S+$/.test(email.value.trim()) ? email : pw).focus(); return; }
  btn.disabled = true; btn.textContent = 'Проверка…';
  await new Promise(r => setTimeout(r, 350));
  try { await AstexAuth.login(email.value, pw.value); location.href = dest(); }
  catch (ex) { err.textContent = ex.message; btn.disabled = false; btn.textContent = 'Вход'; pw.value = ''; pw.focus(); }
});
})();
