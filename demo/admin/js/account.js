(function () {
'use strict';
if (!AstexAuth.require()) return;
const { el, field, input, btn, notice, confirmDialog, check } = AstexUI;
document.getElementById('toolbar').replaceWith(AstexUI.toolbar('account'));
const u = CMS.adminUser(), root = document.getElementById('root');
const when = t => t ? new Intl.DateTimeFormat('bg-BG', { timeZone: 'Europe/Sofia', dateStyle: 'short', timeStyle: 'short' }).format(t) + ' (Европа/София)' : '—';

/* password */
const cur = input({ type: 'password', autocomplete: 'current-password' }), nw = input({ type: 'password', autocomplete: 'new-password' }), rep = input({ type: 'password', autocomplete: 'new-password' });
const err = el('p', { class: 'admin-error', role: 'alert', style: 'padding:0' }), ok = el('p', { role: 'status', style: 'color:#167443;font-weight:700;margin:0' });
const pwForm = el('form', { novalidate: true, onsubmit: async e => {
  e.preventDefault(); err.textContent = ok.textContent = '';
  if (!cur.value || !nw.value || !rep.value) { err.textContent = 'Попълнете всички полета.'; return; }
  try { await AstexAuth.changePassword(cur.value, nw.value, rep.value); cur.value = nw.value = rep.value = ''; ok.textContent = 'Паролата е сменена.'; }
  catch (ex) { err.textContent = ex.message; }
} }, field('Текуща парола', cur), field('Нова парола', nw, { hint: 'Поне 8 знака.' }), field('Повторете новата парола', rep), err, ok, btn('Смени паролата', { type: 'submit', kind: 'primary' }));

/* demo data */
const ADMIN_KEYS = ['cms', 'audit', 'requests', 'orders'], CUSTOMER_KEYS = ['cart', 'favorites', 'customer', 'session', 'quote', 'vat'];
const meter = () => { const used = CMS.usage(); return el('div', {}, el('p', { class: 'admin-hint', text: 'Заето място в браузъра: ' + (used / 1048576).toFixed(2) + ' от ~5 MB' }), el('div', { class: 'admin-meter' }, el('i', { style: 'width:' + Math.min(100, used / 52428.8) + '%' }))); };
const exportJson = () => {
  const data = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('astex-') && !k.startsWith('astex-admin-')) data[k] = localStorage.getItem(k); }
  const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ v: 1, exportedAt: new Date().toISOString(), data }, null, 1)], { type: 'application/json' })), download: 'astex-demo-' + CMS.sofiaToday() + '.json' }); document.body.append(a); a.click(); a.remove();
};
const file = el('input', { type: 'file', accept: 'application/json', hidden: true, onchange: async () => {
  try {
    const j = JSON.parse(await file.files[0].text());
    if (!j || j.v !== 1 || typeof j.data !== 'object' || Object.keys(j.data).some(k => !/^astex-[a-z-]+$/.test(k) || k.startsWith('astex-admin-') || typeof j.data[k] !== 'string')) throw new Error('bad');
    if (!await confirmDialog({ title: 'Импорт на данни', message: 'Текущите данни на демото ще бъдат заменени.', confirm: 'Импортирай', danger: true })) return;
    Object.entries(j.data).forEach(([k, v]) => localStorage.setItem(k, v)); AstexUI.reload('Данните са импортирани.');
  } catch (e) { notice('Файлът не е валиден експорт на демото.', 'bad'); } file.value = '';
} });
const alsoCustomer = check('Изчисти и количката, любимите и профила на клиента', false);
const reset = async () => {
  if (!await confirmDialog({ title: 'Нулиране на данните', message: 'Всички промени от админ панела, поръчки и запитвания ще бъдат изтрити. Витрината се връща към първоначалния си вид.', confirm: 'Нулирай', danger: true })) return;
  [...ADMIN_KEYS, ...(alsoCustomer.input.checked ? CUSTOMER_KEYS : [])].forEach(k => localStorage.removeItem('astex-' + k));
  localStorage.removeItem('astex-admin-throttle');
  AstexUI.reload('Данните са нулирани.');
};
const audit = CMS.rd('audit', []).slice(0, 100);

root.append(
  el('section', { class: 'cms-panel' }, el('h1', { text: 'Акаунт' }), el('p', {}, el('strong', { text: u.name }), ' · ' + u.email), el('p', { class: 'admin-hint', text: 'Последен вход: ' + when(u.lastLoginAt) }),
    el('h2', { text: 'Смяна на паролата' }), pwForm, el('p', {}, el('button', { type: 'button', class: 'admin-button secondary', text: 'Изход', onclick: AstexUI.logout }))),
  el('section', { class: 'cms-panel', style: 'margin-top:16px' }, el('h2', { text: 'Данни за демото' }), meter(),
    el('p', { class: 'admin-hint', text: 'Всичко се пази само в този браузър. Експортът включва промени, поръчки и запитвания.' }),
    el('div', { class: 'cms-actions' }, btn('Експорт (JSON)', { kind: 'secondary', onClick: exportJson }), btn('Импорт (JSON)', { kind: 'secondary', onClick: () => file.click() }), file), el('p', {}, alsoCustomer.el), btn('Нулиране на админ данните', { kind: 'danger', onClick: reset })),
  el('section', { class: 'cms-panel', style: 'margin-top:16px' }, el('h2', { text: 'Журнал' }), audit.length ? el('ul', { class: 'admin-audit' }, audit.map(a => el('li', { text: CMS.fmtDateTime(a.t) + ' · ' + (a.adminName || '—') + ' · ' + a.summary }))) : el('p', { class: 'admin-hint', text: 'Все още няма записи.' }))
);
AstexUI.showFeedback();
})();
