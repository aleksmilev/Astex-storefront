/* Astex CMS core: pure logic shared by the storefront runtime and the admin panel.
   No DOM access except inside storage helpers (localStorage) so it can be tested with node. */
(function (root) {
'use strict';

const VAT_RATE = 1.2;
const SHIPPING_CENTS = 590; // ex-VAT, as stated on the delivery info page
const TIERS = [[10, .95], [5, .97]]; // must equal discount() in prototype.js
const tierFactor = q => q >= 10 ? .95 : q >= 5 ? .97 : 1;
const STR = {
  conflict: 'Записът е променен от друг потребител. Презаредете и опитайте отново.',
  quota: 'Промяната не е запазена. Локалното хранилище е пълно или недостъпно. По-малки снимки ще освободят място.'
};
const ORDER_STATUS = { placed: 'Нова', confirmed: 'Потвърдена', processing: 'В обработка', shipped: 'Изпратена', delivered: 'Доставена', cancelled: 'Отказана' };
const REQUEST_STATUS = { new: 'Нов', processing: 'В обработка', answered: 'Отговорен', closed: 'Затворен' };
const REQUEST_KIND = { quote: 'Оферта', website: 'Сайт', question: 'Въпрос' };

const clone = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const unesc = s => String(s ?? '').replace(/&(amp|lt|gt|quot|#39);/g, (m, c) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[c]));

/* ---------- dates & money ---------- */
const sofiaFmt = typeof Intl !== 'undefined' ? new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Sofia' }) : null;
const sofiaDate = d => sofiaFmt.format(d instanceof Date ? d : new Date(d)); // YYYY-MM-DD
const sofiaToday = () => sofiaDate(new Date());
const eur = cents => new Intl.NumberFormat('bg-BG', { style: 'currency', currency: 'EUR' }).format(cents / 100);
const fmtDateTime = iso => { const d = new Date(iso); return new Intl.DateTimeFormat('bg-BG', { timeZone: 'Europe/Sofia', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }).format(d); };
const toCents = v => { const n = Number(String(v).replace(',', '.').replace(/\s/g, '')); return Number.isFinite(n) ? Math.round(n * 100) : NaN; };
const fromCents = c => (c / 100).toFixed(2).replace('.', ',');

/* ---------- pricing (integer cents) ---------- */
function discountStatus(d, today = sofiaToday()) {
  if (!d || !d.on || !d.value) return 'none';
  if (d.start && today < d.start) return 'scheduled';
  if (d.end && today > d.end) return 'expired';
  return 'active';
}
function pricing(m, today = sofiaToday()) {
  const regular = m.priceCents | 0, d = m.discount || {}, status = discountStatus(d, today);
  let savings = 0;
  if (status === 'active') savings = d.kind === 'amount' ? Math.min(regular, d.value) : Math.round(regular * Math.min(10000, d.value) / 10000);
  const selling = regular - savings;
  const badge = savings > 0 ? (d.display === 'amount' ? '−' + eur(savings) : '−' + Math.round(savings / (regular || 1) * 100) + '%') : '';
  return { regular, status, savings, selling, withVat: Math.round(selling * VAT_RATE), badge };
}

/* ---------- storage ---------- */
const hasLS = () => { try { return typeof localStorage !== 'undefined' && !!localStorage; } catch (e) { return false; } };
const rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem('astex-' + k)); return v ?? d; } catch (e) { return d; } };
const wr = (k, v) => localStorage.setItem('astex-' + k, JSON.stringify(v));

// image de-duplication: identical data URLs are stored once
function packImgs(obj) {
  const text = JSON.stringify(obj), imgs = [], idx = new Map();
  const body = text.replace(/data:image\/[a-z0-9+.-]+;base64,[A-Za-z0-9+/=]+/g, u => { if (!idx.has(u)) { idx.set(u, imgs.length); imgs.push(u); } return '@img' + idx.get(u) + '@'; });
  return JSON.stringify({ imgs, body });
}
function unpackImgs(raw) {
  const o = JSON.parse(raw);
  if (!o || typeof o.body !== 'string') return o;
  return JSON.parse(o.body.replace(/@img(\d+)@/g, (m, i) => o.imgs[i] ?? ''));
}
const emptyState = () => ({ v: 1, rev: 0, texts: {}, images: {}, products: {}, categories: {}, categoryOrder: [], groups: null, home: null, packs: {}, packOrder: null, info: {} });
let cache = { raw: null, state: null };
function getState() {
  if (!hasLS()) return null;
  const raw = localStorage.getItem('astex-cms');
  if (!raw) return null;
  if (cache.raw === raw) return cache.state;
  try { const s = Object.assign(emptyState(), unpackImgs(raw)); cache = { raw, state: s }; return s; } catch (e) { return null; }
}
const fire = () => { if (typeof window !== 'undefined' && window.dispatchEvent) window.dispatchEvent(new CustomEvent('astex:cms-changed')); };
function audit(entry) {
  const a = rd('audit', []), u = adminUser();
  a.unshift(Object.assign({ t: new Date().toISOString(), adminId: u?.id || '', adminName: u?.name || '' }, entry));
  wr('audit', a.slice(0, 500));
}
function writeState(s) {
  try { localStorage.setItem('astex-cms', packImgs(s)); } catch (e) { throw new Error(STR.quota); }
}
/* commit: clone state, mutate, validate by throwing, write once, bump rev, audit */
function commit(mutator, summary, opts = {}) {
  const cur = getState() || emptyState(), next = clone(cur);
  if (opts.expect) {
    const rec = opts.expect.path.reduce((o, k) => o && o[k], cur);
    if ((rec && rec.updatedAt || '') !== (opts.expect.updatedAt || '')) throw new Error(STR.conflict);
  }
  const result = mutator(next);
  next.rev = (cur.rev || 0) + 1;
  writeState(next);
  if (summary) audit({ action: opts.action || 'update', entity: opts.entity || '', entityId: opts.entityId || '', summary });
  fire();
  return result;
}
function usage() {
  let bytes = 0;
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('astex-')) bytes += (k.length + localStorage.getItem(k).length) * 2; }
  return bytes;
}
function onChange(cb) { if (typeof window === 'undefined') return; window.addEventListener('astex:cms-changed', cb); window.addEventListener('storage', e => { if (!e.key || e.key.startsWith('astex-')) cb(); }); }

/* ---------- admin session (read side only; login lives in admin/js/auth.js) ---------- */
const IDLE_MS = 2 * 3600e3, ABS_MS = 12 * 3600e3;
function adminUser() {
  if (!hasLS()) return null;
  const s = rd('admin-session', null);
  return s ? (rd('admin-users', []).find(u => u.id === s.uid) || null) : null;
}
function adminActive(now = Date.now()) {
  if (!hasLS()) return false;
  const s = rd('admin-session', null), u = adminUser();
  if (!s || !u || u.active === false) return false;
  if (now - s.loginAt > ABS_MS || now - s.lastSeen > IDLE_MS) return false;
  return (u.pwdChangedAt || 0) === (s.pwdAt || 0);
}

/* ---------- validation ---------- */
const rx = { email: /^\S+@\S+\.\S+$/, phone: /^[0-9 +\-()]{6,20}$/ };
const V = {
  text(label, val, { max = 220, required = true } = {}) {
    val = String(val ?? '').trim();
    if (!val) return required ? 'Попълнете „' + label + '“.' : '';
    return val.length > max ? '„' + label + '“ е твърде дълго.' : '';
  },
  email: (label, v, required = true) => { v = String(v || '').trim(); return !v ? (required ? 'Попълнете „' + label + '“.' : '') : rx.email.test(v) ? '' : 'Въведете валиден имейл за „' + label + '“.'; },
  phone: (label, v, required = true) => { v = String(v || '').trim(); return !v ? (required ? 'Попълнете „' + label + '“.' : '') : rx.phone.test(v) ? '' : 'Въведете валиден телефон за „' + label + '“.'; },
  date: (label, v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v) ? '' : 'Въведете валидна дата за „' + label + '“.'
};
const fail = (message, field, tab) => ({ ok: false, message, field, tab });
const OK = { ok: true };

function validateProduct(m, ctx = {}) {
  const check = (msg, field, tab) => msg ? fail(msg, field, tab) : null;
  let r;
  if ((r = check(V.text('Име', m.name, { max: 220 }), 'name', 'basic'))) return r;
  if ((r = check(V.text('Код / SKU', m.id, { max: 80 }), 'id', 'basic'))) return r;
  const dup = (ctx.allIds || []).some(x => x.toLowerCase() === String(m.id).trim().toLowerCase() && x !== ctx.originalId);
  if (dup) return fail('Този продуктов код вече се използва.', 'id', 'basic');
  if ((r = check(V.text('Марка', m.brand, { max: 60 }), 'brand', 'basic'))) return r;
  if (!m.category) return fail('Изберете категория.', 'category', 'basic');
  if ((r = check(V.text('Описание', m.description, { max: 12000 }), 'description', 'basic'))) return r;
  if ((r = check(V.text('Гаранция', m.warranty, { max: 60, required: false }), 'warranty', 'basic'))) return r;
  if (m.image?.alt && m.image.alt.length > 250) return fail('„Алтернативен текст“ е твърде дълъг.', 'image.alt', 'images');
  if (!Number.isInteger(m.priceCents) || m.priceCents < 0 || (m.stock !== false && m.priceCents === 0 && !m.archived)) return fail('Въведете валидна неотрицателна стойност за „Цена“.', 'priceCents', 'prices');
  const d = m.discount || {};
  if (d.on) {
    if (!Number.isInteger(d.value) || d.value <= 0) return fail('Въведете валидна стойност за „Намаление“.', 'discount.value', 'prices');
    if (d.kind === 'percent' && d.value > 10000) return fail('Намалението не може да надвишава редовната цена (100%).', 'discount.value', 'prices');
    if (d.kind === 'amount' && d.value > m.priceCents) return fail('Намалението не може да надвишава редовната цена (100%).', 'discount.value', 'prices');
    if ((r = check(V.date('Начална дата', d.start), 'discount.start', 'prices'))) return r;
    if ((r = check(V.date('Крайна дата', d.end), 'discount.end', 'prices'))) return r;
    if (d.start && d.end && d.end < d.start) return fail('Крайната дата трябва да е след или равна на началната.', 'discount.end', 'prices');
  }
  const opts = m.options || [];
  if (opts.length > 6) return fail('Допустими са най-много 6 групи опции.', 'options', 'options');
  for (let i = 0; i < opts.length; i++) {
    const g = opts[i];
    if ((r = check(V.text('Група', g.label, { max: 60 }), 'options.' + i + '.label', 'options'))) return r;
    if (!g.choices?.length) return fail('Всяка група опции трябва да има поне един избор.', 'options.' + i + '.label', 'options');
    if (g.choices.length > 10) return fail('Допустими са най-много 10 избора в група.', 'options.' + i + '.label', 'options');
    for (let j = 0; j < g.choices.length; j++) {
      const c = g.choices[j];
      if ((r = check(V.text('Избор', c.label, { max: 60 }), 'options.' + i + '.choices.' + j + '.label', 'options'))) return r;
      if (!Number.isInteger(c.extraCents) || c.extraCents < 0) return fail('Въведете валидна неотрицателна стойност за „Доплащане“.', 'options.' + i + '.choices.' + j + '.extra', 'options');
      if (j === 0 && c.extraCents !== 0) return fail('Първият избор е по подразбиране и не може да има доплащане.', 'options.' + i + '.choices.' + j + '.extra', 'options');
    }
  }
  const specs = m.specs || [];
  if (specs.length > 60) return fail('Допустими са най-много 60 характеристики.', 'specs', 'specs');
  for (let i = 0; i < specs.length; i++) {
    if ((r = check(V.text('Характеристика', specs[i].value, { max: 400 }), 'specs.' + i + '.value', 'specs'))) return r;
    if (/ · /.test(specs[i].value)) return fail('„Характеристика“ не може да съдържа „ · “.', 'specs.' + i + '.value', 'specs');
  }
  return OK;
}
function validateCategory(c, all, originalId) {
  const name = String(c.name || '').trim();
  if (!name) return fail('Попълнете „Име на категорията“.', 'name');
  if (name.length > 100) return fail('„Име на категорията“ е твърде дълго.', 'name');
  if (/[<>]/.test(name)) return fail('Името не може да съдържа „<“ или „>“.', 'name');
  if (all.some(x => x.id !== originalId && x.name.toLowerCase() === name.toLowerCase())) return fail('Изберете уникално име на категорията.', 'name');
  if ((c.description || '').length > 1200) return fail('„Описание“ е твърде дълго.', 'description');
  return OK;
}
function validatePack(p) {
  let m;
  if ((m = V.text('Име', p.name, { max: 100 }))) return fail(m, 'name');
  if ((m = V.text('Заглавие', p.title, { max: 40 }))) return fail(m, 'title');
  if ((m = V.text('Работни места', p.seats, { max: 60 }))) return fail(m, 'seats');
  if (!p.items.length) return fail('Добавете поне една точка.', 'items');
  if (p.items.length > 12) return fail('Допустими са най-много 12 точки.', 'items');
  for (const it of p.items) if (!it.trim() || it.length > 160) return fail('Всяка точка трябва да е между 1 и 160 знака.', 'items');
  return OK;
}

/* ---------- sanitiser for limited rich text (info pages) ---------- */
const ALLOWED = new Set(['A', 'P', 'UL', 'OL', 'LI', 'STRONG', 'EM', 'BR', 'TABLE', 'TBODY', 'THEAD', 'TR', 'TH', 'TD', 'H3']);
function sanitizeHtml(html) {
  if (typeof document === 'undefined') return String(html).replace(/<\/?(script|style|iframe|object|embed)[^>]*>/gi, '').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, '');
  const t = document.createElement('template');
  t.innerHTML = html;
  (function walk(node) {
    for (const el of [...node.children]) {
      if (!ALLOWED.has(el.tagName)) { if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED)$/.test(el.tagName)) el.remove(); else { walk(el); el.replaceWith(...el.childNodes); } continue; }
      for (const a of [...el.attributes]) {
        const ok = el.tagName === 'A' && (a.name === 'href' && /^(https?:|mailto:|tel:|[a-z0-9_.\-]+\.html|#)/i.test(a.value.trim()));
        if (!ok) el.removeAttribute(a.name);
      }
      walk(el);
    }
  })(t.content);
  return t.innerHTML;
}

/* ---------- product models & projection ---------- */
const BASE_OPTIONS = {
  'AX-1001': [
    { label: 'Памет (RAM)', choices: [{ label: '16 GB', extraCents: 0 }, { label: '32 GB', extraCents: 7000 }] },
    { label: 'Диск', choices: [{ label: '512 GB SSD', extraCents: 0 }, { label: '1 TB SSD', extraCents: 6000 }] }
  ]
};
const LEGACY_DISCOUNT = { on: true, kind: 'percent', value: 1500, display: 'percent', start: '', end: '' };
const NO_DISCOUNT = { on: false, kind: 'percent', value: 0, display: 'percent', start: '', end: '' };
function parseImg(str) {
  const s = String(str || ''), src = /src="([^"]*)"/.exec(s), a = /alt="([^"]*)"/.exec(s) || /alt='([^']*)'/.exec(s);
  return { src: src ? unesc(src[1]) : '', alt: a ? unesc(a[1]) : '' };
}
const imgHtml = img => '<img class="product-photo" src="' + esc(img.src) + '" alt="' + esc(img.alt) + '" loading="lazy">';

/* model of an untouched baseline product (legacy promo products become a 15 % rule when that reproduces the price) */
function baseModel(p) {
  const priceC = Math.round(p.price * 100);
  let priceCents = priceC, discount = clone(NO_DISCOUNT);
  if (p.promo) {
    const regular = Math.round(p.price / .85 * 100), probe = { priceCents: regular, discount: LEGACY_DISCOUNT };
    if (pricing(probe, '2000-01-01').selling === priceC) { priceCents = regular; discount = clone(LEGACY_DISCOUNT); }
  }
  return {
    id: p.id, name: p.name, brand: p.brand, category: p.category,
    specs: String(p.spec || '').split(' · ').filter(Boolean).map(value => ({ value })),
    description: p.description || '', warranty: p.warranty || '', stock: !!p.stock,
    priceCents, discount, options: clone(BASE_OPTIONS[p.id] || []), image: parseImg(p.image), archived: false, legacyPromo: !!p.promo
  };
}
function effectiveModel(base, ov) {
  const m = base ? baseModel(base) : {};
  return Object.assign(m, clone(ov || {}));
}
function productFromModel(m, orig, today) {
  const pr = pricing(m, today);
  const out = Object.assign({}, orig || { markup: '', photo: '', sku: m.id });
  Object.assign(out, {
    id: m.id, sku: m.id, name: m.name, brand: m.brand, category: m.categoryName || m.category,
    spec: (m.specs || []).map(s => s.value).join(' · '), description: m.description, warranty: m.warranty,
    stock: !!m.stock, price: pr.selling / 100, old: pr.savings > 0 ? pr.regular / 100 : null, badge: pr.badge,
    promo: pr.status === 'active', options: clone(m.options || []),
    image: m.image && m.image.src ? imgHtml(m.image) : (orig ? orig.image : '')
  });
  return out;
}

/* ---------- categories ---------- */
const BASE_GROUPS = [{ id: 'g0', name: 'Компютри и периферия' }, { id: 'g1', name: 'ИТ инфраструктура' }, { id: 'g2', name: 'Софтуер и услуги' }];
const BASE_CATEGORIES = [
  ['Лаптопи', 'g0'], ['Настолни компютри', 'g0'], ['Монитори', 'g0'], ['Сървъри и сторидж', 'g1'], ['Мрежово оборудване', 'g1'], ['Принтери и МФУ', 'g0'],
  ['Периферия и аксесоари', 'g0'], ['UPS и захранване', 'g1'], ['Софтуер и лицензи', 'g2'], ['Сигурност и архивиране', 'g1'], ['Изработка на сайтове', 'g2'], ['Услуги и поддръжка', 'g2']
].map(([name, group]) => ({ id: name, name, group, description: '', image: null, archived: false, page: name === 'Изработка на сайтове' ? 'websites.html' : name === 'Услуги и поддръжка' ? 'info.html?page=services' : '' }));
const MEGA_ORDER = ['Лаптопи', 'Настолни компютри', 'Монитори', 'Принтери и МФУ', 'Периферия и аксесоари', 'Сървъри и сторидж', 'Мрежово оборудване', 'UPS и захранване', 'Сигурност и архивиране', 'Софтуер и лицензи', 'Изработка на сайтове', 'Услуги и поддръжка'];
function categoryList(state) {
  const ov = state?.categories || {}, byId = {};
  for (const c of BASE_CATEGORIES) byId[c.id] = Object.assign({}, c, ov[c.id] || {});
  for (const id in ov) if (!byId[id]) byId[id] = Object.assign({ description: '', image: null, archived: false, group: 'g0' }, ov[id]);
  const order = (state?.categoryOrder?.length ? state.categoryOrder : MEGA_ORDER).filter(id => byId[id]);
  for (const id in byId) if (!order.includes(id)) order.push(id);
  return order.map(id => byId[id]);
}
const DEFAULT_HOME = { sections: ['hero', 'strip', 'top', 'info', 'packs', 'promo', 'how'], hidden: [], featured: ['AX-1001', 'AX-1002', 'AX-1003', 'AX-1004', 'AX-1005', 'AX-1006', 'AX-1007', 'AX-1008'], popular: ['AX-1009', 'AX-1010', 'AX-1011', 'AX-1012'] };
const groupList = state => state?.groups?.length ? state.groups : BASE_GROUPS;
const catLink = c => c.page || 'category.html?cat=' + encodeURIComponent(c.name);

/* ---------- packs ---------- */
const PS = {
  art: 'background: #ffffff; border: 1px solid #dfe3ea; border-radius: 6px; overflow: hidden; display: flex; flex-direction: column',
  head: 'padding: 20px 24px; background: #181626; color: #ffffff; display: flex; align-items: baseline; justify-content: space-between; gap: 12px',
  title: "font-family: 'Sofia Sans Condensed', 'Arial Narrow', sans-serif; font-weight: 800; font-size: 28px; line-height: 1.1; text-transform: uppercase",
  seats: 'font-size: 15px; font-weight: 700; color: #c8f03c',
  body: 'flex-grow: 1; padding: 20px 24px 24px; display: flex; flex-direction: column; gap: 18px',
  ul: 'margin: 0; padding-left: 20px; list-style: square; display: flex; flex-direction: column; gap: 8px; font-size: 15px',
  foot: 'margin-top: auto; display: flex; flex-direction: column; gap: 12px',
  note: 'font-size: 14px; color: #5b6676',
  cta: 'min-height: 46px; border-radius: 6px; background: #5b3fd6; color: #ffffff; font-size: 15px; font-weight: 700; display: flex; align-items: center; justify-content: center; text-decoration: none'
};
function packMarkup(m) {
  return '<article style="' + PS.art + '">\n<img class="pack-photo" src="' + esc(m.image.src) + '" alt="' + esc(m.image.alt) + '"><div style="' + PS.head + '"><span style="' + PS.title + '">' + esc(m.title) + '</span><span style="' + PS.seats + '">' + esc(m.seats) + '</span></div>\n<div style="' + PS.body + '">\n<ul style="' + PS.ul + '">\n' + m.items.map(i => '<li>' + esc(i) + '</li>').join('\n') + '\n</ul>\n<div style="' + PS.foot + '"><span style="' + PS.note + '">' + esc(m.note) + '</span><a href="quote.html" style="' + PS.cta + '" data-pack="' + esc(m.id) + '">' + esc(m.cta) + '</a></div>\n</div>\n</article>';
}
function parsePack(p) {
  const s = p.markup, img = /<img class="pack-photo" src="([^"]*)" alt="([^"]*)">/.exec(s) || [], t = /text-transform: uppercase">([^<]*)<\/span><span[^>]*>([^<]*)<\/span>/.exec(s) || [];
  return {
    id: p.id, name: p.name, title: unesc(t[1] || ''), seats: unesc(t[2] || ''), image: { src: unesc(img[1] || ''), alt: unesc(img[2] || '') },
    items: [...s.matchAll(/<li>([^<]*)<\/li>/g)].map(m => unesc(m[1])), note: unesc((/color: #5b6676">([^<]*)<\/span><a/.exec(s) || [])[1] || ''),
    cta: unesc((/data-pack="[^"]*">([^<]*)<\/a>/.exec(s) || [])[1] || ''), hidden: false
  };
}

/* ---------- projection ---------- */
function project(base, state, today = sofiaToday()) {
  state = state || emptyState();
  const cats = categoryList(state), catById = Object.fromEntries(cats.map(c => [c.id, c])), activeCats = cats.filter(c => !c.archived);
  const nameOf = id => (catById[id] || { name: id }).name;
  const products = [];
  const seen = new Set();
  for (const p of base.CATALOG) {
    seen.add(p.id);
    const ov = state.products[p.id];
    if (ov?.archived) continue;
    const m = effectiveModel(p, ov);
    // untouched baseline products keep every original string byte-for-byte
    if (!ov) {
      const o = Object.assign({}, p), pr = pricing(m, today);
      o.old = pr.savings > 0 ? pr.regular / 100 : null; o.badge = pr.badge; o.options = m.options; o.category = nameOf(m.category);
      products.push(o); continue;
    }
    m.categoryName = nameOf(m.category);
    products.push(productFromModel(m, p, today));
  }
  for (const id in state.products) {
    const ov = state.products[id];
    if (seen.has(id) || ov.archived) continue;
    const m = Object.assign({ specs: [], options: [], discount: clone(NO_DISCOUNT), stock: true, description: '', warranty: '', image: { src: '', alt: '' } }, clone(ov));
    m.categoryName = nameOf(m.category);
    products.push(productFromModel(m, null, today));
  }
  // products in archived categories stay visible only through direct links; hide them from lists
  const hiddenCats = new Set(cats.filter(c => c.archived).map(c => c.name));
  const catalog = products.filter(p => !hiddenCats.has(p.category));
  let packs = base.PACKS.map(parsePack);
  const po = state.packs || {};
  packs = packs.map(p => po[p.id] ? Object.assign(p, clone(po[p.id])) : p);
  for (const id in po) if (!packs.some(p => p.id === id)) packs.push(clone(po[id]));
  if (state.packOrder?.length) packs.sort((a, b) => (state.packOrder.indexOf(a.id) + 1 || 99) - (state.packOrder.indexOf(b.id) + 1 || 99));
  const packOut = base.PACKS.map(p => p.id).every(id => !po[id]) && !Object.keys(po).length && !state.packOrder
    ? base.PACKS : packs.filter(p => !p.hidden).map(p => ({ id: p.id, name: p.name, markup: packMarkup(p) }));
  const info = clone(base.INFO_PAGES);
  for (const k in state.info || {}) info[k] = Object.assign(info[k] || {}, clone(state.info[k]));
  return { CATALOG: catalog, ALL_PRODUCTS: products, PACKS: packOut, PACK_MODELS: packs, INFO_PAGES: info, CATEGORIES: activeCats.map(c => c.name), categories: cats, groups: groupList(state), aliases: Object.fromEntries(cats.map(c => [c.id, c.name])) };
}

/* ---------- orders & requests ---------- */
function migrateOrders(rows) {
  return (rows || []).map(o => {
    if (o.v === 2) return o;
    const iso = (() => { const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(o.date || ''); return m ? new Date(Date.UTC(+m[3], m[2] - 1, +m[1], 9)).toISOString() : new Date(0).toISOString(); })();
    const cents = Math.round((o.total || 0) * 100);
    return {
      v: 2, id: o.id, legacy: true, createdAt: iso, status: o.status || 'placed', customer: { name: '', company: '', email: o.customer || '', phone: '', accountEmail: o.customer || null },
      delivery: { method: 'delivery', city: '', postalCode: '', address: '', notes: '' }, items: [], qty: o.qty || 0,
      totals: { subtotalCents: cents, vatCents: Math.round(cents * .2), shippingCents: 0, totalCents: Math.round(cents * 1.2) }, vatShown: true,
      admin: { note: '', shipmentRef: '', proforma: '', paid: false, paidOn: '' }, events: [{ t: iso, type: 'status', from: '', to: o.status || 'placed', by: 'Система' }], updatedAt: iso
    };
  });
}
const rnd7 = () => String(Math.floor(1000000 + Math.random() * 9000000));
function newOrderId(existing = []) { let id; do id = 'AX-' + rnd7(); while (existing.some(o => o.id === id)); return id; }
function newRequestId(existing = []) { let id; do id = 'RQ-' + rnd7(); while (existing.some(o => o.id === id)); return id; }
/* lines: [{id,name,code,options:[{label,choice,extraCents}],qty,price (ex-VAT incl. option extras, before tiers),image}] */
function buildOrder({ lines, customer, delivery, vatShown, existing = [], now = new Date() }) {
  const items = lines.map(l => {
    const unitCents = Math.round(l.price * tierFactor(l.qty) * 100);
    return { id: l.id, name: l.name, code: l.code || l.id, options: l.options || [], qty: l.qty, unitCents, lineCents: unitCents * l.qty, image: l.image || '' };
  });
  const subtotalCents = items.reduce((s, i) => s + i.lineCents, 0), shippingCents = items.length ? SHIPPING_CENTS : 0;
  const vatCents = Math.round((subtotalCents + shippingCents) * (VAT_RATE - 1));
  const iso = now.toISOString();
  return {
    v: 2, id: newOrderId(existing), createdAt: iso, status: 'placed', customer, delivery, items,
    totals: { subtotalCents, vatCents, shippingCents, totalCents: subtotalCents + shippingCents + vatCents }, vatShown: !!vatShown,
    admin: { note: '', shipmentRef: '', proforma: '', paid: false, paidOn: '' }, events: [{ t: iso, type: 'status', from: '', to: 'placed', by: 'Система' }], updatedAt: iso
  };
}
function buildRequest({ kind, fields, items = [], productId = '', existing = [], now = new Date() }) {
  const iso = now.toISOString();
  return Object.assign({ id: newRequestId(existing), kind, createdAt: iso, status: 'new', name: '', company: '', email: '', phone: '', message: '', items, productId, adminNote: '', events: [{ t: iso, type: 'status', from: '', to: 'new', by: 'Система' }], updatedAt: iso }, fields);
}
const orderQty = o => o.legacy ? (o.qty || 0) : o.items.reduce((s, i) => s + i.qty, 0);
function searchOrder(o, q) {
  q = String(q || '').trim().replace(/^#/, '').toLocaleLowerCase('bg');
  if (!q) return true;
  const hay = [o.id, o.customer.name, o.customer.company, o.customer.email, o.customer.phone, (o.customer.phone || '').replace(/\s/g, ''), ...o.items.flatMap(i => [i.name, i.code])].join(' ').toLocaleLowerCase('bg');
  if (/^\d{1,7}$/.test(q) && o.id.replace(/^AX-/, '').startsWith(q)) return true;
  return hay.includes(q) || hay.includes(q.replace(/\s/g, ''));
}
const inDateRange = (iso, from, to) => { const d = sofiaDate(iso); return (!from || d >= from) && (!to || d <= to); };

const api = {
  VAT_RATE, SHIPPING_CENTS, TIERS, tierFactor, STR, ORDER_STATUS, REQUEST_STATUS, REQUEST_KIND, clone, esc, unesc,
  sofiaDate, sofiaToday, eur, fmtDateTime, toCents, fromCents, discountStatus, pricing,
  rd, wr, getState, emptyState, commit, usage, onChange, audit, packImgs, unpackImgs, adminUser, adminActive,
  V, validateProduct, validateCategory, validatePack, sanitizeHtml,
  BASE_OPTIONS, DEFAULT_HOME, parseImg, imgHtml, baseModel, effectiveModel, productFromModel, BASE_GROUPS, BASE_CATEGORIES, categoryList, groupList, catLink,
  packMarkup, parsePack, project, migrateOrders, newOrderId, newRequestId, buildOrder, buildRequest, orderQty, searchOrder, inDateRange
};
root.CMS = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
