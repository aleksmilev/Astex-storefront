/* Storefront runtime: layers admin overrides on top of the generated baseline (catalog.js, info-content.js)
   and boots the visual editor when an admin session exists. Loaded before prototype.js. */
(function () {
'use strict';
let state = null;
try {
  window.CMS_BASE = { CATALOG: window.CATALOG, PACKS: window.PACKS, INFO_PAGES: window.INFO_PAGES };
  state = CMS.getState();
  const out = CMS.project(window.CMS_BASE, state);
  window.CATALOG = out.CATALOG; window.PACKS = out.PACKS; window.INFO_PAGES = out.INFO_PAGES; window.CATEGORIES = out.CATEGORIES;
  window.CATEGORY_ALIASES = out.aliases;
  window.CATEGORY_PAGES = Object.fromEntries(out.categories.filter(c => c.page).map(c => [c.name, c.page]));
  window.CMS_EDITED = state ? state.products : {};
  window.CMS_PROJECTION = out;
  // a changed phone / e-mail is propagated into the rich text of the info pages
  const sw = (from, to) => { if (!to || to === from) return; for (const k in INFO_PAGES) INFO_PAGES[k].sections = INFO_PAGES[k].sections.map(([h, t]) => [h, t.split(from).join(to)]); };
  if (state) { sw('+359 2 000 00 00', state.texts['shared.phone']); sw('office@astex.example', state.texts['shared.email']); }
} catch (e) {
  if (!window.__cmsWarned) { window.__cmsWarned = true; console.error('CMS overrides ignored:', e); }
  if (window.CMS_BASE) { window.CATALOG = CMS_BASE.CATALOG; window.PACKS = CMS_BASE.PACKS; window.INFO_PAGES = CMS_BASE.INFO_PAGES; }
  state = null;
}

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const params = new URLSearchParams(location.search);

function domPass() {
  CMS_REG.tagSections();
  if (!state) return;
  CMS_REG.applyTexts(state.texts, state.images);
  const out = window.CMS_PROJECTION, hasCats = Object.keys(state.categories).length || state.categoryOrder.length || state.groups;
  if (hasCats) {
    const box = $('.category-columns');
    if (box) {
      const lastId = out.groups[out.groups.length - 1].id;
      box.innerHTML = out.groups.map(g => {
        const cs = out.categories.filter(c => !c.archived && (out.groups.some(x => x.id === c.group) ? c.group : lastId) === g.id);
        return cs.length ? '<div class="category-group"><h3>' + CMS.esc(g.name) + '</h3>' + cs.map(c => '<a href="' + CMS.esc(CMS.catLink(c)) + '">' + CMS.esc(c.name) + '</a>').join('') + '</div>' : '';
      }).join('');
    }
    const aside = $('aside[aria-label="Категории"]');
    if (aside) {
      const byLink = new Map();
      for (const a of $$('a', aside)) {
        const h = a.getAttribute('href'), cat = h.startsWith('category.html?cat=') ? decodeURIComponent(h.split('cat=')[1]) : h === 'websites.html' ? 'Изработка на сайтове' : 'Услуги и поддръжка';
        byLink.set(cat, a);
      }
      for (const c of out.categories) {
        const a = byLink.get(c.id); if (!a) continue;
        if (c.archived) { a.remove(); continue; }
        const n = [...a.childNodes].find(x => x.nodeType === 3 && x.nodeValue.trim()); if (n) n.nodeValue = c.name;
        a.setAttribute('href', CMS.catLink(c)); aside.append(a);
      }
    }
  }
  const home = state.home;
  if (home && $('.home-photo-hero')) {
    const main = $('main'), el = id => $('[data-cms-section=' + id + ']', main);
    const order = (home.sections || []).filter(id => el(id));
    for (const [id] of CMS_REG.HOME_SECTIONS) if (!order.includes(id) && el(id)) order.push(id);
    order.forEach(id => main.append(el(id)));
    for (const [id] of CMS_REG.HOME_SECTIONS) if (el(id)) el(id).style.display = (home.hidden || []).includes(id) ? 'none' : '';
    const fill = (sec, ids) => {
      const grid = $('[data-cms-section=' + sec + ']>div:nth-child(2)'), ok = (ids || []).filter(id => CATALOG.some(p => p.id === id));
      if (grid && Array.isArray(ids)) grid.innerHTML = ok.map(id => '<article class="real-product" data-product="' + CMS.esc(id) + '"><div></div></article>').join('');
    };
    fill('top', home.featured); fill('promo', home.popular);
  }
  if (Object.keys(state.packs).length || state.packOrder) {
    const grid = $('[data-cms-section=packs]>div:nth-child(2)');
    if (grid) grid.innerHTML = PACKS.map(p => p.markup).join('');
  }
}
try { domPass(); } catch (e) { console.error('CMS DOM pass failed:', e); }

/* ---- admin mode ---- */
try {
  if (params.get('preview') === '1') sessionStorage.setItem('astex-admin-preview', '1');
  if (params.get('preview') === '0') sessionStorage.removeItem('astex-admin-preview');
} catch (e) { /* storage unavailable */ }
const preview = (() => { try { return sessionStorage.getItem('astex-admin-preview') === '1'; } catch (e) { return false; } })();
if (CMS.adminActive()) {
  if (preview) {
    const a = document.createElement('a');
    a.href = 'admin/manage.html'; a.textContent = 'Админ панел'; a.setAttribute('style', 'position:fixed;left:12px;bottom:12px;z-index:99;background:#181626;color:#fff;padding:8px 14px;border-radius:6px;font:700 13px system-ui,sans-serif;opacity:.85');
    a.addEventListener('click', () => { try { sessionStorage.removeItem('astex-admin-preview'); } catch (e) { /* ignore */ } });
    document.addEventListener('DOMContentLoaded', () => document.body.append(a));
  } else {
    document.documentElement.classList.add('admin-view');
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'admin/admin.css'; document.head.append(css);
    const load = src => new Promise(res => { const s = document.createElement('script'); s.src = src; s.onload = s.onerror = res; document.head.append(s); });
    const boot = async () => { for (const f of ['ui.js', 'images.js', 'editor.js']) await load('admin/js/' + f); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  }
}
})();
