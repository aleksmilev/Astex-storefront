/* Shared admin data helpers (read side). All writes go through CMS.commit(). */
(function (root) {
'use strict';
const base = () => ({ CATALOG: window.CATALOG, PACKS: window.PACKS, INFO_PAGES: window.INFO_PAGES });
const state = () => CMS.getState() || CMS.emptyState();
/* every product incl. archived, as effective models with pricing attached */
function products() {
  const st = state(), today = CMS.sofiaToday(), cats = Object.fromEntries(CMS.categoryList(st).map(c => [c.id, c]));
  const out = [], seen = new Set();
  for (const p of CATALOG) { seen.add(p.id); out.push(CMS.effectiveModel(p, st.products[p.id])); }
  for (const id in st.products) if (!seen.has(id)) out.push(Object.assign({ specs: [], options: [], discount: CMS.clone({ on: false, kind: 'percent', value: 0, display: 'percent', start: '', end: '' }), image: { src: '', alt: '' } }, CMS.clone(st.products[id])));
  return out.map(m => Object.assign(m, { pr: CMS.pricing(m, today), catName: (cats[m.category] || { name: m.category }).name, overridden: !!st.products[m.id] }));
}
const product = id => products().find(p => p.id === id);
const allIds = () => products().map(p => p.id);
const thumb = m => { const s = m.image?.src; return AstexUI.el('span', { class: 'cms-thumb' }, s ? AstexUI.el('img', { src: AstexUI.imgSrc(s), alt: '' }) : 'Няма снимка'); };
const categories = () => CMS.categoryList(state());
const orders = () => CMS.migrateOrders(CMS.rd('orders', []));
const requests = () => CMS.rd('requests', []);
const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const norm = s => String(s ?? '').toLocaleLowerCase('bg');
const moveItem = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return arr; const a = arr.slice(); [a[i], a[j]] = [a[j], a[i]]; return a; };
const conflictError = () => Object.assign(new Error(CMS.STR.conflict), { conflict: true });
function wrapCommit(fn) { try { return fn(); } catch (e) { if (e.message === CMS.STR.conflict) e.conflict = true; throw e; } }
const registry = {};
root.AstexData = { base, state, products, product, allIds, thumb, categories, orders, requests, debounce, norm, moveItem, conflictError, wrapCommit };
root.AstexTabs = registry;
})(window);
