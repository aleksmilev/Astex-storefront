/* Visual editor: runs on the normal storefront pages when an admin session exists (loaded by cms-runtime.js). */
(function () {
'use strict';
const { el, field, input, textarea, btn, iconBtn, icon, modal, confirmDialog, section } = AstexUI;
const page = location.pathname.split('/').pop() || 'index.html', params = new URLSearchParams(location.search);
const q = CMS_REG.q;

/* ---- toolbar ---- */
let extra = null;
if (page === 'product.html' && params.get('id')) extra = AstexUI.link('Редактирай продукта', 'admin/manage.html?tab=products&edit=' + encodeURIComponent(params.get('id')), { kind: 'small' });
document.body.prepend(AstexUI.toolbar('site', { extra }));
AstexUI.showFeedback();

/* ---- validation of a registry field value ---- */
function check(f, v) {
  v = v.trim();
  if (!v) return 'Попълнете „' + f.label + '“.';
  if (v.length > f.max) return '„' + f.label + '“ е твърде дълго.';
  if (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(v)) return 'Въведете валиден имейл за „' + f.label + '“.';
  if (f.type === 'tel' && !/^[0-9 +\-()]{6,20}$/.test(v)) return 'Въведете валиден телефон за „' + f.label + '“.';
  if (f.type === 'url' && !/^(https?:|mailto:|tel:|[A-Za-z0-9_\-./?=&%#]+$)/.test(v)) return 'Въведете валиден адрес за „' + f.label + '“.';
  return '';
}

/* ---- group dialog ---- */
function editGroup(g) {
  const fields = CMS_REG.fieldsOf(g), controls = new Map(), initial = {};
  let pickers = [];
  return modal({
    title: g.title, wide: g.images?.length > 0,
    body(form, ctx) {
      const body = el('div', { class: 'admin-tab-panel' }), left = el('div', { class: 'admin-modal-section' });
      for (const f of g.fields) {
        if (f.heading) { left.append(el('h3', { text: f.heading })); continue; }
        const val = CMS_REG.readField(f); if (val === null) continue;
        initial[f.key] = val;
        const c = f.type === 'long' ? textarea({ rows: f.max > 200 ? 4 : 2, value: val, maxLength: f.max }) : input({ type: f.type === 'tel' ? 'tel' : f.type === 'email' ? 'email' : 'text', value: val, maxLength: f.max });
        c.name = f.key; controls.set(f, c); left.append(field(f.label, c));
      }
      body.append(left);
      for (const im of g.images || []) {
        const node = q(im.sel)[0]; if (!node) continue;
        const p = AstexImages.imagePicker({ value: { src: node.getAttribute('src'), alt: node.getAttribute('alt') || '' }, label: im.label, lock: v => ctx.lock(v, 'Изчакайте обработката на изображението.'), onChange: () => ctx.touch() });
        pickers.push([im, p]); body.append(p.el);
      }
      ctx.g = g; return body;
    },
    async onSave(form, ctx) {
      const changed = {};
      for (const [f, c] of controls) { const e = check(f, c.value); if (e) { const x = new Error(e); x.focus = () => c.focus(); throw x; } if (c.value.trim() !== initial[f.key]) changed[f.key] = c.value.trim(); }
      const imgs = {};
      for (const [im, p] of pickers) { const v = p.get(); if (v.src !== p.original || v.alt !== (q(im.sel)[0].getAttribute('alt') || '')) imgs[im.key] = v; }
      if (!Object.keys(changed).length && !Object.keys(imgs).length) return null;
      for (const k in imgs) { const p = pickers.find(x => x[0].key === k)[1]; if (p.original && imgs[k].src !== p.original && !await confirmDialog({ title: 'Замяна на изображение', message: 'Новото изображение ще замени текущото при запазване на промените.', confirm: 'Замени изображението' })) throw new Error('Промените не са запазени.'); }
      CMS.commit(s => { Object.assign(s.texts, changed); Object.assign(s.images, imgs); }, 'Редактирана част от сайта: ' + g.title, { entity: 'content', entityId: g.id });
      AstexUI.reload('Промените са запазени.'); return true;
    }
  });
}

/* ---- info page dialog ---- */
function editInfo(id) {
  const cur = INFO_PAGES[id], d = { title: cur.title, lead: cur.lead, sections: cur.sections.map(([h, t]) => ({ h, t, orig: t })) };
  return modal({
    title: 'Страница: ' + cur.title, wide: true,
    body(form, ctx) {
      const box = el('div', { class: 'admin-sections-edit' });
      const draw = () => {
        box.textContent = '';
        d.sections.forEach((s, i) => {
          const prev = el('div', { class: 'admin-card' }); prev.innerHTML = CMS.sanitizeHtml(s.t);
          const ta = textarea({ rows: 6, value: s.t, maxLength: 12000, 'aria-label': 'Съдържание на раздел ' + (i + 1), oninput: e => { s.t = e.target.value; prev.innerHTML = CMS.sanitizeHtml(s.t); } });
          box.append(el('div', { class: 'admin-card' }, el('div', { class: 'admin-card-head' }, el('h4', { text: 'Раздел ' + (i + 1) }), el('div', { class: 'cms-actions' }, iconBtn('up', 'Нагоре', () => { d.sections = AstexData_move(d.sections, i, -1); ctx.touch(); draw(); }), iconBtn('down', 'Надолу', () => { d.sections = AstexData_move(d.sections, i, 1); ctx.touch(); draw(); }), iconBtn('trash', 'Премахни раздела', () => { d.sections.splice(i, 1); ctx.touch(); draw(); }, 'danger'))),
            field('Заглавие на раздела', input({ value: s.h, maxLength: 160, oninput: e => { s.h = e.target.value; } })), field('Съдържание', ta, { hint: 'Позволени: p, a, ul, ol, li, strong, em, br, table. Останалото се премахва при запазване.' }), el('p', { class: 'admin-hint', text: 'Преглед:' }), prev));
        });
        box.append(btn('Добави раздел', { kind: 'secondary', icon: 'plus', onClick: () => { d.sections.push({ h: '', t: '<p></p>', orig: null }); ctx.touch(); draw(); } }));
      };
      draw();
      return el('div', { class: 'admin-tab-panel' }, field('Заглавие', input({ value: d.title, maxLength: 120, oninput: e => { d.title = e.target.value; } })), field('Въведение', textarea({ rows: 2, value: d.lead, maxLength: 600, oninput: e => { d.lead = e.target.value; } })), box);
    },
    async onSave() {
      const m = CMS.V.text('Заглавие', d.title, { max: 120 }) || CMS.V.text('Въведение', d.lead, { max: 600 }); if (m) throw new Error(m);
      for (const s of d.sections) { const e = CMS.V.text('Заглавие на раздела', s.h, { max: 160 }) || CMS.V.text('Съдържание', s.t, { max: 12000 }); if (e) throw new Error(e); }
      const sections = d.sections.map(s => [s.h.trim(), s.t === s.orig ? s.t : CMS.sanitizeHtml(s.t)]);
      CMS.commit(s => { s.info[id] = { title: d.title.trim(), lead: d.lead.trim(), sections }; }, 'Редактирана страница: ' + d.title, { entity: 'info', entityId: id });
      AstexUI.reload('Промените са запазени.'); return true;
    }
  });
}
const AstexData_move = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return arr; const a = arr.slice(); [a[i], a[j]] = [a[j], a[i]]; return a; };

/* ---- pencils ---- */
function pencil(label, onClick, host, o = {}) {
  const b = el('button', { type: 'button', class: 'admin-overlay ' + (o.cls || ''), 'aria-label': 'Редактирай: ' + label, title: 'Редактирай: ' + label, onclick: e => { e.preventDefault(); e.stopPropagation(); onClick(); } }, icon('pencil', 16));
  if (o.after) { o.after.after(b); return b; }
  const inLink = host.tagName === 'A' || host.closest('a');
  if (inLink) {
    const par = host.parentElement; if (getComputedStyle(par).position === 'static') par.style.position = 'relative';
    const place = () => { b.style.left = host.offsetLeft + host.offsetWidth - 40 + 'px'; b.style.top = host.offsetTop + 4 + 'px'; b.style.right = 'auto'; };
    par.append(b); place(); addEventListener('resize', place);
  } else { if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; host.classList.add('admin-edit-host'); host.append(b); }
  return b;
}
for (const g of CMS_REG.groups) {
  if (g.page && g.page !== page) continue;
  const host = q(g.host)[0]; if (!host || !CMS_REG.fieldsOf(g).some(f => CMS_REG.readField(f) !== null) && !g.images?.length) continue;
  pencil(g.title, () => editGroup(g), host);
}
if (page === 'info.html') { const h1 = q('#dynamic-page h1')[0], id = params.get('page') in INFO_PAGES ? params.get('page') : 'about'; if (h1) pencil(INFO_PAGES[id].title, () => editInfo(id), null, { cls: 'inline', after: h1 }); }
if (page === 'category.html' && params.get('cat')) {
  const name = window.CATEGORY_ALIASES?.[params.get('cat')] || params.get('cat'), id = Object.keys(CATEGORY_ALIASES).find(k => CATEGORY_ALIASES[k] === name), h1 = q('main h1')[0];
  if (id && h1) pencil('категория „' + name + '“', () => { location.href = 'admin/manage.html?tab=categories&edit=' + encodeURIComponent(id); }, null, { cls: 'inline', after: h1 });
}
/* product cards (re-rendered by the catalogue filters, so observe) */
function decorateCards() {
  for (const a of q('main article[data-product]')) {
    if (a.querySelector(':scope .admin-overlay')) continue;
    const vis = a.querySelector('.product-visual') || a; if (getComputedStyle(vis).position === 'static') vis.style.position = 'relative';
    const id = a.dataset.product, b = pencil('продукт ' + id, () => { location.href = 'admin/manage.html?tab=products&edit=' + encodeURIComponent(id); }, vis, { cls: 'card' }); b.style.cssText += ';top:auto;bottom:8px;left:8px;right:auto';
  }
}
decorateCards();
const main = q('main')[0]; if (main) { let t; new MutationObserver(() => { clearTimeout(t); t = setTimeout(decorateCards, 60); }).observe(main, { childList: true, subtree: true }); }
})();
