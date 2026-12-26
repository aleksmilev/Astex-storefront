/* AstexUI: small DOM toolkit for the admin panel (and the in-place visual editor). Text goes through textContent by default. */
(function (root) {
'use strict';
const inAdmin = /\/admin\/[^/]*$/.test(location.pathname);
const ADMIN = inAdmin ? '' : 'admin/', SITE = inAdmin ? '../' : '';
const ICONS = {
  pencil: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', plus: 'M12 5v14M5 12h14', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', up: 'm6 15 6-6 6 6', down: 'm6 9 6 6 6-6',
  shield: 'M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6zM9 12l2 2 4-4', upload: 'M12 16V4M7 9l5-5 5 5M5 20h14', check: 'm5 12 5 5 9-10', close: 'M6 6l12 12M18 6L6 18',
  refresh: 'M20 12a8 8 0 1 1-2.5-5.8M20 4v5h-5', phone: 'M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z', mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'
};
const NS = 'http://www.w3.org/2000/svg';
function icon(name, size = 18) {
  const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'admin-icon');
  p.setAttribute('d', ICONS[name] || ''); s.append(p); return s;
}
function el(tag, props, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else if (k in n && k !== 'list' && k !== 'form' && typeof v !== 'object' && !k.includes('-')) { try { n[k] = v; } catch (e) { n.setAttribute(k, v); } }
    else n.setAttribute(k, v === true ? '' : v);
  }
  const add = k => { if (k == null || k === false) return; if (Array.isArray(k)) k.forEach(add); else n.append(k.nodeType ? k : document.createTextNode(String(k))); };
  kids.forEach(add); return n;
}
let uid = 0; const nextId = p => 'ax-' + p + (++uid);

/* controls */
const btn = (label, o = {}) => el('button', { type: o.type || 'button', class: 'admin-button ' + (o.kind || ''), onclick: o.onClick, disabled: o.disabled, title: o.title, 'aria-label': o.aria }, o.icon ? icon(o.icon, 16) : null, label);
const iconBtn = (name, label, onClick, kind = '') => el('button', { type: 'button', class: 'admin-icon-btn ' + kind, 'aria-label': label, title: label, onclick: onClick }, icon(name, 16));
const link = (label, href, o = {}) => el('a', { class: 'admin-button ' + (o.kind || ''), href, target: o.target, rel: o.target ? 'noopener' : null }, o.icon ? icon(o.icon, 16) : null, label);
function field(label, control, o = {}) {
  const id = control.id || (control.id = nextId('f')), hint = o.hint ? el('small', { class: 'admin-hint', id: id + '-h', text: o.hint }) : null;
  if (hint) control.setAttribute('aria-describedby', id + '-h');
  return el('div', { class: 'admin-field' + (o.full ? ' full' : '') }, el('label', { for: id, text: label }), control, hint);
}
const input = (o = {}) => el('input', Object.assign({ type: 'text', autocomplete: 'off' }, o));
const textarea = (o = {}) => el('textarea', Object.assign({ rows: 4 }, o));
const select = (options, value, o = {}) => { const s = el('select', o, options.map(x => { const [v, t] = Array.isArray(x) ? x : [x, x]; return el('option', { value: v, text: t }); })); if (value != null) s.value = value; return s; };
const check = (label, checked, o = {}) => { const c = el('input', Object.assign({ type: 'checkbox', checked: !!checked }, o)); return { input: c, el: el('label', { class: 'admin-check' }, c, el('span', { text: label })) }; };
const grid = (...kids) => el('div', { class: 'admin-grid' }, kids);
const section = (title, ...kids) => el('section', { class: 'admin-modal-section' }, title ? el('h3', { text: title }) : null, kids);
const errorText = () => el('p', { class: 'admin-error', role: 'alert' });
const chip = (text, kind = '') => el('span', { class: 'cms-chip ' + kind, text });

/* feedback */
function notice(msg, kind = '') {
  let box = document.querySelector('.admin-toasts');
  if (!box) { box = el('div', { class: 'admin-toasts admin-view', 'aria-live': 'polite' }); document.body.append(box); }
  const t = el('div', { class: 'admin-toast ' + kind, role: 'status', text: msg }); box.append(t); setTimeout(() => t.remove(), 3400);
}
function reload(msg) { try { sessionStorage.setItem('astex-admin-feedback', JSON.stringify({ msg, y: scrollY })); } catch (e) { /* ignore */ } location.reload(); }
function showFeedback() {
  try { const raw = sessionStorage.getItem('astex-admin-feedback'); if (!raw) return; sessionStorage.removeItem('astex-admin-feedback'); const f = JSON.parse(raw); notice(f.msg); scrollTo(0, f.y || 0); } catch (e) { /* ignore */ }
}

/* dialogs */
function confirmDialog({ title, message, confirm = 'Потвърди', cancel = 'Отказ', danger = false }) {
  return new Promise(res => {
    const id = nextId('c'), dlg = el('dialog', { class: 'admin-dialog admin-small admin-confirm admin-view', 'aria-labelledby': id });
    const done = v => { dlg.close(); dlg.remove(); res(v); };
    dlg.append(el('div', { class: 'admin-modal-body' }, el('h2', { id, class: danger ? 'danger' : '', text: title, tabindex: -1 }), el('p', { text: message })),
      el('div', { class: 'admin-modal-foot' }, btn(cancel, { kind: 'secondary', onClick: () => done(false) }), btn(confirm, { kind: danger ? 'danger' : 'primary', onClick: () => done(true) })));
    dlg.addEventListener('cancel', e => { e.preventDefault(); done(false); });
    document.body.append(dlg); dlg.showModal(); dlg.querySelector('h2').focus();
  });
}
const serialize = f => [...f.elements].map(e => e.type === 'checkbox' || e.type === 'radio' ? (e.checked ? 1 : 0) : e.type === 'file' ? '' : e.value).join('\u0001');
/* modal({title, description, wide, small, saveLabel, body(form, ctx), onSave(form, ctx), hideSave, foot}) -> Promise(result | null) */
function modal(o) {
  return new Promise(resolve => {
    const id = nextId('m'), ctx = { forced: false, touch() { ctx.forced = true; }, busy: false };
    const dlg = el('dialog', { class: 'admin-dialog admin-view' + (o.wide ? ' admin-wide' : '') + (o.small ? ' admin-small' : ''), 'aria-labelledby': id });
    const form = el('form', { novalidate: true }), err = errorText();
    const closeBtn = iconBtn('close', 'Затвори', () => request());
    const save = o.hideSave ? null : btn(o.saveLabel || 'Запази промените', { type: 'submit', kind: 'primary', icon: 'check' });
    ctx.dialog = dlg; ctx.form = form; ctx.setError = (m, name) => { err.textContent = m || ''; if (name) { const t = form.querySelector('[name="' + name + '"]'); if (t) { t.focus(); t.setAttribute('aria-invalid', 'true'); } } };
    ctx.lock = (v, why) => { ctx.locked = v ? why : ''; if (save) save.disabled = ctx.busy || !!v; };
    const bodyDiv = el('div', { class: 'admin-modal-body' });
    form.append(el('div', { class: 'admin-modal-head' }, el('div', {}, el('h2', { id, text: o.title, tabindex: -1 }), o.description ? el('p', { class: 'admin-hint', text: o.description }) : null), closeBtn), bodyDiv, err,
      el('div', { class: 'admin-modal-foot' }, o.foot || null, btn(o.hideSave ? 'Затвори' : 'Отказ', { kind: 'secondary', onClick: () => request() }), save));
    dlg.append(form); document.body.append(dlg);
    bodyDiv.append(o.body(form, ctx));
    let initial; const dirty = () => ctx.forced || serialize(form) !== initial;
    const finish = v => { dlg.close(); dlg.remove(); resolve(v); };
    function request() {
      if (o.confirmDirty !== false && !o.hideSave && dirty()) confirmDialog({ title: 'Отхвърляне на промените', message: 'Имате незапазени промени. Искате ли да ги отхвърлите?', confirm: 'Отхвърли', danger: true }).then(ok => { if (ok) finish(null); });
      else finish(null);
    }
    dlg.addEventListener('cancel', e => { e.preventDefault(); request(); });
    form.addEventListener('submit', async e => {
      e.preventDefault(); if (ctx.busy) return;
      if (ctx.locked) { ctx.setError(ctx.locked); return; }
      ctx.setError(''); form.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
      ctx.busy = true; if (save) { save.disabled = true; save.dataset.label = save.textContent; save.append(' …'); }
      try { const r = await o.onSave(form, ctx); finish(r === undefined ? true : r); }
      catch (ex) { ctx.setError(ex.message || String(ex)); if (ex.focus) ex.focus(); if (ex.tab && ctx.selectTab) ctx.selectTab(ex.tab); if (ex.field) { const t = form.querySelector('[data-field="' + ex.field + '"]'); if (t) t.focus(); } if (ex.conflict) err.append(' ', btn('Презареди', { kind: 'secondary', onClick: () => location.reload() })); }
      finally { ctx.busy = false; if (save) { save.disabled = !!ctx.locked; save.textContent = ''; save.append(icon('check', 16), o.saveLabel || 'Запази промените'); } }
    });
    dlg.showModal(); initial = serialize(form); dlg.querySelector('h2').focus();
    if (o.onOpen) o.onOpen(form, ctx);
    ctx.resetDirty = () => { initial = serialize(form); ctx.forced = false; };
  });
}
/* link guard for in-page unsaved state */
function guardDirty(isDirty) {
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (!a || !isDirty() || a.target === '_blank' || e.defaultPrevented) return;
    e.preventDefault();
    confirmDialog({ title: 'Незапазени промени', message: 'Преминаването към друга страница ще отхвърли незапазените промени.', confirm: 'Продължи', danger: true }).then(ok => { if (ok) { onbeforeunload = null; location.href = a.href; } });
  }, true);
}
/* accessible tabs: returns {el, select(id)} ; panels is {id: node} */
function tabs(items, panels, onSelect) {
  const list = el('div', { class: 'admin-tabs', role: 'tablist' }), wrap = el('div', {}, list);
  const btns = {}, ps = {};
  const select = (id, focus) => {
    for (const [k, b] of Object.entries(btns)) { const on = k === id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; ps[k].hidden = !on; }
    if (focus) btns[id].focus(); if (onSelect) onSelect(id);
  };
  items.forEach(([id, label], i) => {
    btns[id] = el('button', { type: 'button', role: 'tab', id: 'tab-' + id + uid, 'aria-controls': 'panel-' + id + uid, class: 'admin-tab', text: label, onclick: () => select(id) });
    ps[id] = el('div', { role: 'tabpanel', id: 'panel-' + id + uid, class: 'admin-tab-panel', 'aria-labelledby': btns[id].id }, panels[id]); list.append(btns[id]); wrap.append(ps[id]);
    btns[id].addEventListener('keydown', e => { const ids = items.map(x => x[0]); let j = ids.indexOf(id); if (e.key === 'ArrowRight') j = (j + 1) % ids.length; else if (e.key === 'ArrowLeft') j = (j + ids.length - 1) % ids.length; else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = ids.length - 1; else return; e.preventDefault(); select(ids[j], true); });
  });
  uid++; select(items[0][0]); return { el: wrap, select };
}

/* toolbar */
function logout() {
  try { CMS.audit({ action: 'logout', entity: 'admin', summary: 'Изход' }); localStorage.removeItem('astex-admin-session'); } catch (e) { /* ignore */ }
  location.href = ADMIN + 'portal.html';
}
function toolbar(active, o = {}) {
  const nav = el('nav', { class: 'admin-toolbar-actions', 'aria-label': 'Административна навигация' },
    el('a', { href: SITE + 'index.html?preview=1', text: 'Потребителски изглед' }),
    el('a', { href: ADMIN + 'manage.html', text: 'Управление', class: 'pill', 'aria-current': active === 'manage' ? 'page' : null }),
    el('a', { href: ADMIN + 'account.html', text: 'Парола', 'aria-current': active === 'account' ? 'page' : null }),
    el('button', { type: 'button', class: 'linklike', text: 'Изход', onclick: logout }));
  let used = ''; try { used = (CMS.usage() / 1048576).toFixed(1) + ' / 5 MB'; } catch (e) { /* ignore */ }
  return el('header', { class: 'admin-toolbar admin-view', title: 'Заето място: ' + used }, el('div', { class: 'admin-toolbar-inner' }, el('a', { class: 'admin-brand', href: ADMIN + 'manage.html' }, icon('shield', 20), 'Административен панел'), nav, o.extra || null));
}
const money = c => CMS.eur(c);
const imgSrc = s => !s || /^(data:|https?:|\/)/.test(s) ? s : SITE + s;
root.AstexUI = { ADMIN, SITE, inAdmin, el, icon, btn, iconBtn, link, field, input, textarea, select, check, grid, section, errorText, chip, notice, reload, showFeedback, modal, confirmDialog, guardDirty, tabs, toolbar, logout, money, imgSrc, nextId };
})(window);
