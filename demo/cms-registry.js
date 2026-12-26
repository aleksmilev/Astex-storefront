/* Editable groups of the storefront. The HTML stays the source of truth for default text:
   the registry only says WHERE a value lives and HOW to write it. Hosts/targets are CSS selectors,
   so the header and footer pasted into every page are covered without touching the pages. */
(function (root) {
'use strict';
const TOP = 'body>div>div:first-child', TOPC = TOP + '>div>div:first-child>span:nth-child(', TOPL = TOP + '>div>div:last-child>a:nth-child(';
const FOOT = 'footer>div>div:first-child>span:nth-child(', BRAND = '.store-header .header-inner>a:first-child>span:last-child>span:nth-child(';
const S = 'main>[data-cms-section=';
const T = (sel, mode = 'text') => [sel, mode];
const f = (key, label, t, o = {}) => Object.assign({ key, label, type: 'text', max: 160, t: Array.isArray(t[0]) ? t : [t] }, o);

const groups = [
  { id: 'shared.topbar', title: 'Горна лента', host: TOP, fields: [
    f('shared.phone', 'Телефон', [T(TOPC + '1)', 'tail'), T(FOOT + '5)')], { type: 'tel', max: 20 }),
    f('shared.hours', 'Работно време', T(TOPC + '2)', 'tail'), { max: 60 }),
    f('shared.email', 'Имейл', [T(TOPC + '3)', 'tail'), T(FOOT + '6)')], { type: 'email', max: 80 }),
    ...[1, 2, 3, 4].flatMap(k => [{ heading: 'Връзка ' + k },
      f('shared.link' + k, 'Текст', T(TOPL + k + ')'), { max: 40 }),
      f('shared.link' + k + '.href', 'Адрес', T(TOPL + k + ')', 'href'), { max: 200, type: 'url' })])
  ] },
  { id: 'shared.brand', title: 'Лого', host: '.store-header .header-inner>a:first-child', fields: [
    f('shared.brand', 'Име на сайта', [T(BRAND + '1)'), T('footer>div>div:first-child>span:nth-child(1)')], { max: 30 }),
    f('shared.tagline', 'Подзаглавие на логото', T(BRAND + '2)'), { max: 40 })
  ] },
  { id: 'shared.footer', title: 'Контакти', host: 'footer', fields: [
    f('shared.company', 'Фирма', T(FOOT + '2)'), { max: 80 }),
    f('shared.eik', 'ЕИК', T(FOOT + '3)'), { max: 40 }),
    f('shared.address', 'Адрес', T(FOOT + '4)'), { max: 120 }),
    f('shared.phone', 'Телефон', [T(TOPC + '1)', 'tail'), T(FOOT + '5)')], { type: 'tel', max: 20 }),
    f('shared.email', 'Имейл', [T(TOPC + '3)', 'tail'), T(FOOT + '6)')], { type: 'email', max: 80 }),
    f('shared.note', 'Бележка в долната част', T('.footer-note'), { type: 'long', max: 300 })
  ] },
  { id: 'home.hero', title: 'Основен банер', page: 'index.html', host: '.home-photo-hero', fields: [
    f('home.hero.title', 'Заглавие', T('.hero-copy h1', 'lines'), { type: 'long', max: 120 }),
    f('home.hero.lead', 'Описание', T('.hero-copy>p'), { type: 'long', max: 600 }),
    f('home.hero.cta', 'Текст на бутона', T('.hero-actions .btn'), { max: 60 }),
    f('home.hero.cta2', 'Текст на втората връзка', T('.hero-quote', 'first'), { max: 60 }),
    f('home.hero.note', 'Бележка под бутоните', T('.hero-note'), { max: 120 })
  ], images: [{ key: 'home.hero', label: 'Снимка на банера', sel: '.home-photo-hero .hero-image' }] },
  { id: 'home.strip', title: 'Предимства', page: 'index.html', host: S + 'strip]', fields: [1, 2, 3, 4, 5].flatMap(k => [{ heading: 'Предимство ' + k },
    f('home.strip.' + k + '.t', 'Заглавие', T(S + 'strip]>div>div:nth-child(' + k + ')>div>div:nth-child(1)'), { max: 60 }),
    f('home.strip.' + k + '.d', 'Описание', T(S + 'strip]>div>div:nth-child(' + k + ')>div>div:nth-child(2)'), { max: 120 })]) },
  { id: 'home.top', title: 'Заглавна лента: Топ продукти', page: 'index.html', host: S + 'top]>div:first-child', fields: [
    f('home.top.title', 'Заглавие', T(S + 'top]>div:first-child h2'), { max: 60 }), f('home.top.link', 'Текст на връзката', T(S + 'top]>div:first-child a'), { max: 60 })] },
  ...[0, 1].map(k => ({ id: 'home.info.' + k, title: 'Информационен блок ' + (k + 1), page: 'index.html', host: S + 'info]>.promo-' + k, fields: [
    f('home.info.' + k + '.eyebrow', 'Надпис', T(S + 'info]>.promo-' + k + '>div>span:nth-child(1)'), { max: 60 }),
    f('home.info.' + k + '.title', 'Заглавие', T(S + 'info]>.promo-' + k + '>div>span:nth-child(2)'), { max: 80 }),
    f('home.info.' + k + '.text', 'Описание', T(S + 'info]>.promo-' + k + '>div>span:nth-child(3)'), { type: 'long', max: 200 }),
    f('home.info.' + k + '.cta', 'Текст на бутона', T(S + 'info]>.promo-' + k + '>div>a'), { max: 40 })] })),
  { id: 'home.packs', title: 'Заглавна лента: Готови пакети', page: 'index.html', host: S + 'packs]>div:first-child', fields: [
    f('home.packs.title', 'Заглавие', T(S + 'packs]>div:first-child h2'), { max: 60 }), f('home.packs.note', 'Поясняващ текст', T(S + 'packs]>div:first-child>span'), { max: 100 })] },
  { id: 'home.promo', title: 'Заглавна лента: Промоции', page: 'index.html', host: S + 'promo]>div:first-child', fields: [
    f('home.promo.title', 'Заглавие', T(S + 'promo]>div:first-child h2'), { max: 60 }), f('home.promo.link', 'Текст на връзката', T(S + 'promo]>div:first-child a'), { max: 60 })] },
  { id: 'home.how', title: 'Как работим с фирми', page: 'index.html', host: S + 'how]>div:first-child', fields: [
    f('home.how.title', 'Заглавие', T(S + 'how]>div:first-child h2'), { max: 60 }),
    ...[1, 2, 3, 4].flatMap(k => [{ heading: 'Стъпка ' + k },
      f('home.how.' + k + '.t', 'Заглавие', T(S + 'how]>div:nth-child(2)>div:nth-child(' + k + ')>span:nth-child(2)'), { max: 60 }),
      f('home.how.' + k + '.d', 'Описание', T(S + 'how]>div:nth-child(2)>div:nth-child(' + k + ')>span:nth-child(3)'), { type: 'long', max: 200 })])] }
];
const HOME_SECTIONS = [['hero', 'Основен банер'], ['strip', 'Предимства'], ['top', 'Топ продукти за офиса'], ['info', 'Информационни блокове'], ['packs', 'Готови пакети'], ['promo', 'Промоции'], ['how', 'Как работим с фирми']];

/* mark the home page sections so selectors and ordering do not depend on position */
function tagSections(doc = document) {
  const main = doc.querySelector('main'); if (!main || !doc.querySelector('.home-photo-hero')) return false;
  const kids = [...main.children];
  const map = { hero: kids[0], strip: kids[1], top: kids[2], info: kids[3], packs: doc.getElementById('packs'), promo: doc.getElementById('promo'), how: doc.getElementById('how') };
  for (const k in map) if (map[k]) map[k].setAttribute('data-cms-section', k);
  return true;
}
const q = (sel, doc = document) => { try { return [...doc.querySelectorAll(sel)]; } catch (e) { return []; } };
function lastText(el) { const n = [...el.childNodes].reverse().find(c => c.nodeType === 3 && c.nodeValue.trim()); return n || null; }
function readTarget([sel, mode], doc = document) {
  const el = q(sel, doc)[0]; if (!el) return null;
  if (mode === 'href') return el.getAttribute('href') || '';
  if (mode === 'tail') return (lastText(el)?.nodeValue || '').trim();
  if (mode === 'first') return ([...el.childNodes].find(c => c.nodeType === 3 && c.nodeValue.trim())?.nodeValue || '').trim();
  if (mode === 'lines') return [...el.childNodes].map(c => c.nodeName === 'BR' ? '\n' : c.textContent).join('').trim();
  return el.textContent.trim();
}
function writeTarget([sel, mode], value, doc = document) {
  for (const el of q(sel, doc)) {
    if (mode === 'href') el.setAttribute('href', value);
    else if (mode === 'tail') { const n = lastText(el); if (n) n.nodeValue = value; else el.append(value); }
    else if (mode === 'first') { const n = [...el.childNodes].find(c => c.nodeType === 3 && c.nodeValue.trim()); if (n) n.nodeValue = value + ' '; else el.prepend(value); }
    else if (mode === 'lines') { el.textContent = ''; value.split('\n').forEach((l, i) => { if (i) el.append(doc.createElement('br')); el.append(l); }); }
    else el.textContent = value;
  }
}
const fieldsOf = g => g.fields.filter(x => !x.heading);
const readField = (fld, doc) => { for (const t of fld.t) { const v = readTarget(t, doc); if (v !== null) return v; } return null; };
const find = id => groups.find(g => g.id === id);
function applyTexts(texts, images, doc = document) {
  tagSections(doc);
  const seen = new Set();
  for (const g of groups) {
    for (const fld of fieldsOf(g)) if (texts && texts[fld.key] !== undefined && !seen.has(fld.key)) { seen.add(fld.key); for (const t of fld.t) writeTarget(t, texts[fld.key], doc); }
    for (const im of g.images || []) { const o = images && images[im.key]; if (o) for (const el of q(im.sel, doc)) { if (o.src) el.setAttribute('src', o.src); el.setAttribute('alt', o.alt || ''); } }
  }
}

root.CMS_REG = { groups, HOME_SECTIONS, find, fieldsOf, tagSections, readField, applyTexts, q };
if (typeof module !== 'undefined') module.exports = root.CMS_REG;
})(typeof globalThis !== 'undefined' ? globalThis : this);
