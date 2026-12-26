/* Manage screen: tab router + products, categories, home page and promotions tabs. */
(function () {
'use strict';
if (!AstexAuth.require()) return;
const { el, field, input, select, btn, iconBtn, chip, notice, confirmDialog } = AstexUI;
const eur = CMS.eur;

/* ---------- products ---------- */
const PF = { q: '', state: 'active', sort: 'name' };
function productRow(m) {
  const pr = m.pr, active = pr.status === 'active', hasExtra = (m.options || []).some(g => g.choices.some(c => c.extraCents > 0));
  return el('li', { class: 'cms-row' }, AstexData.thumb(m),
    el('div', { class: 'cms-identity' }, el('strong', { text: m.name }), el('small', { text: m.id + ' · ' + m.catName + ' · ' + m.brand })),
    el('div', { class: 'cms-price' }, (hasExtra ? 'от ' : '') + eur(pr.selling), active ? el('s', { text: eur(pr.regular) }) : null, el('small', { text: 'с ДДС ' + eur(pr.withVat) })),
    active ? chip('Промоция ' + pr.badge, 'info') : null, chip(m.archived ? 'Архивиран' : 'Активен', m.archived ? 'muted' : 'ok'), m.stock ? null : chip('По заявка', 'warn'),
    el('div', { class: 'cms-actions' }, btn('Редактирай', { kind: 'secondary', icon: 'pencil', onClick: () => AstexProductEditor.open({ id: m.id }) }), btn('Дублирай', { kind: 'secondary', onClick: () => AstexProductEditor.open({ id: m.id, mode: 'duplicate' }) }),
      m.archived ? btn('Възстанови', { kind: 'secondary', onClick: () => AstexProductEditor.setArchived(m.id, false) }) : btn('Архивирай', { kind: 'danger', onClick: () => AstexProductEditor.setArchived(m.id, true) })));
}
const SORTS = { name: (a, b) => a.name.localeCompare(b.name, 'bg'), id: (a, b) => a.id.localeCompare(b.id), price: (a, b) => a.pr.selling - b.pr.selling, changed: (a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')) };
function renderProducts(root) {
  const q = input({ type: 'search', value: PF.q, placeholder: 'Име или продуктов код…' }), st = select([['active', 'Активни'], ['archived', 'Архивирани'], ['all', 'Всички']], PF.state), so = select([['name', 'Име'], ['id', 'Код'], ['price', 'Цена'], ['changed', 'Последно променени']], PF.sort);
  const count = el('span', { class: 'cms-count', 'aria-live': 'polite' }), list = el('ul', { class: 'cms-list' });
  root.append(el('section', { class: 'cms-panel' }, el('div', { class: 'cms-panel-head' }, el('h2', { text: 'Продукти' }), btn('Нов продукт', { kind: 'primary', icon: 'plus', onClick: () => AstexProductEditor.open({ mode: 'new' }) })),
    el('div', { class: 'cms-filters' }, el('div', { class: 'admin-field grow' }, el('label', { for: 'pq', text: 'Търсене на продукт' }), Object.assign(q, { id: 'pq' })), field('Състояние', st), field('Подреди по', so), count), list));
  const draw = () => {
    Object.assign(PF, { q: q.value, state: st.value, sort: so.value });
    const t = AstexData.norm(PF.q), rows = AstexData.products().filter(m => (PF.state === 'all' || (PF.state === 'archived') === !!m.archived) && (!t || AstexData.norm(m.name + ' ' + m.id).includes(t))).sort(SORTS[PF.sort]);
    count.textContent = rows.length + (rows.length === 1 ? ' продукт' : ' продукта'); list.textContent = '';
    if (!rows.length) list.append(el('li', { class: 'cms-empty' }, el('strong', { text: 'Няма продукти.' }), 'Променете търсенето или филтъра.'));
    rows.forEach(m => list.append(productRow(m)));
  };
  q.addEventListener('input', AstexData.debounce(draw)); [st, so].forEach(x => x.addEventListener('change', draw)); draw();
}

/* ---------- categories ---------- */
function renderCategories(root) {
  const st = AstexData.state(), cats = AstexData.categories(), groups = CMS.groupList(st).map(g => Object.assign({}, g)), prods = AstexData.products();
  const panel = el('section', { class: 'cms-panel' });
  panel.append(el('div', { class: 'cms-panel-head' }, el('h2', { text: 'Категории' }), btn('Нова категория', { kind: 'primary', icon: 'plus', onClick: () => AstexCategoryEditor.open() })),
    el('p', { class: 'admin-hint', text: 'Подредбата определя менюто и списъка с категории. Категориите са групирани в менюто „Каталог“ по групи.' }));
  /* menu groups */
  const gBox = el('div', { class: 'admin-tab-panel' });
  const drawGroups = () => {
    gBox.textContent = '';
    groups.forEach((g, i) => gBox.append(el('div', { class: 'admin-spec-row' }, input({ value: g.name, maxLength: 60, 'aria-label': 'Име на група ' + (i + 1), oninput: e => { g.name = e.target.value; } }), iconBtn('up', 'Нагоре', () => { const a = AstexData.moveItem(groups, i, -1); groups.splice(0, groups.length, ...a); drawGroups(); }), iconBtn('down', 'Надолу', () => { const a = AstexData.moveItem(groups, i, 1); groups.splice(0, groups.length, ...a); drawGroups(); }), el('span'))));
    gBox.append(btn('Запази групите', { kind: 'secondary', onClick: () => { if (groups.some(g => !g.name.trim() || g.name.length > 60)) { notice('Името на групата е задължително (до 60 знака).', 'bad'); return; } CMS.commit(s => { s.groups = groups.map(g => ({ id: g.id, name: g.name.trim() })); }, 'Редактирани групи в менюто', { entity: 'category' }); AstexUI.reload('Групите са запазени.'); } }));
  };
  drawGroups(); panel.append(el('details', { class: 'admin-card' }, el('summary', { text: 'Групи в менюто' }), gBox));
  const ul = el('ul', { class: 'cms-list' });
  cats.forEach((c, i) => {
    const n = prods.filter(p => p.category === c.id && !p.archived).length, img = c.image?.src ? { image: c.image } : prods.find(p => p.category === c.id && p.image?.src);
    ul.append(el('li', { class: 'cms-row' }, el('div', { class: 'cms-actions' }, iconBtn('up', 'Премести нагоре', () => reorder(i, -1)), iconBtn('down', 'Премести надолу', () => reorder(i, 1))),
      el('span', { class: 'cms-thumb' }, img?.image?.src ? el('img', { src: AstexUI.imgSrc(img.image.src), alt: '' }) : 'Няма снимка'),
      el('div', { class: 'cms-identity' }, el('strong', { text: c.name }), el('small', { text: (c.page ? '/' + c.page : '/' + c.id) + (c.page ? '' : ' · ' + n + (n === 1 ? ' активен продукт' : ' активни продукта')) + ' · ' + (groups.find(g => g.id === c.group)?.name || '') })),
      chip(c.archived ? 'Архивирана' : 'Активна', c.archived ? 'muted' : 'ok'),
      el('div', { class: 'cms-actions' }, btn('Редактирай', { kind: 'secondary', icon: 'pencil', onClick: () => AstexCategoryEditor.open({ id: c.id }) }), c.archived ? btn('Възстанови', { kind: 'secondary', onClick: () => AstexCategoryEditor.setArchived(c.id, false) }) : btn('Архивирай', { kind: 'danger', onClick: () => AstexCategoryEditor.setArchived(c.id, true) }))));
  });
  panel.append(ul); root.append(panel);
  function reorder(i, d) { const ids = AstexData.moveItem(cats.map(c => c.id), i, d); CMS.commit(s => { s.categoryOrder = ids; }, 'Подредба на категориите', { entity: 'category' }); AstexUI.reload('Подредбата е запазена.'); }
}

/* ---------- home page ---------- */
function renderHome(root) {
  const st = AstexData.state(), h = CMS.clone(Object.assign({}, CMS.DEFAULT_HOME, st.home || {})); for (const k of ['sections', 'hidden', 'featured', 'popular']) if (!Array.isArray(h[k])) h[k] = CMS.clone(CMS.DEFAULT_HOME[k]);
  const orig = JSON.stringify(h), prods = AstexData.products(), byId = Object.fromEntries(prods.map(p => [p.id, p]));
  const dirty = () => JSON.stringify(h) !== orig; AstexUI.guardDirty(dirty);
  const secBox = el('ul', { class: 'cms-list' }), lists = { featured: el('div'), popular: el('div') };
  const NAMES = Object.fromEntries(CMS_REG.HOME_SECTIONS);
  const drawSections = () => {
    secBox.textContent = '';
    h.sections.forEach((id, i) => secBox.append(el('li', { class: 'cms-row' }, el('div', { class: 'cms-actions' }, iconBtn('up', 'Нагоре', () => { h.sections = AstexData.moveItem(h.sections, i, -1); drawSections(); }), iconBtn('down', 'Надолу', () => { h.sections = AstexData.moveItem(h.sections, i, 1); drawSections(); })), el('div', { class: 'cms-identity' }, el('strong', { text: NAMES[id] })),
      AstexUI.check('Видима', !h.hidden.includes(id), { onchange: e => { h.hidden = e.target.checked ? h.hidden.filter(x => x !== id) : [...h.hidden, id]; } }).el)));
  };
  const panel = (key, title) => {
    const box = lists[key], sel = select([['', 'Изберете продукт'], ...prods.filter(p => !p.archived).map(p => [p.id, p.name + ' · ' + p.id])], '');
    const draw = () => {
      box.textContent = '';
      const ul = el('ul', { class: 'cms-list' });
      h[key].forEach((id, i) => { const p = byId[id]; ul.append(el('li', { class: 'cms-row' }, el('div', { class: 'cms-actions' }, iconBtn('up', 'Нагоре', () => { h[key] = AstexData.moveItem(h[key], i, -1); draw(); }), iconBtn('down', 'Надолу', () => { h[key] = AstexData.moveItem(h[key], i, 1); draw(); })), p ? AstexData.thumb(p) : null, el('div', { class: 'cms-identity' }, el('strong', { text: p ? p.name : id }), el('small', { text: p ? p.id + (p.archived ? ' · Архивиран: не се показва във витрината' : '') : 'Продуктът не съществува' })), iconBtn('trash', 'Премахни ' + (p ? p.name : id), () => { h[key].splice(i, 1); draw(); }, 'danger'))); });
      box.append(h[key].length ? ul : el('p', { class: 'cms-empty', text: 'Списъкът е празен — секцията ще бъде без продукти.' }), el('div', { class: 'cms-add-row' }, sel, btn('Добави', { icon: 'plus', kind: 'secondary', onClick: () => { if (!sel.value) return; if (h[key].includes(sel.value)) { notice('Продуктът вече е в списъка.', 'bad'); return; } if (h[key].length >= 12) { notice('Най-много 12 продукта в списък.', 'bad'); return; } h[key].push(sel.value); draw(); } })));
    };
    draw(); return el('div', { class: 'cms-subpanel' }, el('h3', { text: title }), box);
  };
  drawSections();
  root.append(el('section', { class: 'cms-panel' }, el('div', { class: 'cms-panel-head' }, el('h2', { text: 'Начална страница' }), el('div', { class: 'cms-actions' }, btn('Отказ', { kind: 'secondary', onClick: () => location.reload() }), btn('Запази подредбата', { kind: 'primary', icon: 'check', onClick: () => { CMS.commit(s => { s.home = CMS.clone(h); }, 'Редактирана начална страница', { entity: 'home' }); AstexUI.reload('Подредбата е запазена.'); } }))),
    el('p', { class: 'admin-hint', text: 'Нищо не се променя във витрината, докато не натиснете „Запази подредбата“. Най-много 12 продукта във всеки списък.' }), el('h3', { text: 'Секции на началната страница' }), secBox,
    el('div', { class: 'cms-home-panels' }, panel('featured', 'Топ продукти за офиса'), panel('popular', 'Промоции'))));
}

/* ---------- promotions ---------- */
const QF = { q: '', status: 'all' };
function renderPromotions(root) {
  const q = input({ type: 'search', value: QF.q, placeholder: 'Име или продуктов код…' }), st = select([['all', 'Всички продукти'], ['active', 'Активни'], ['scheduled', 'Планирани'], ['expired', 'Изтекли'], ['none', 'Без намаление']], QF.status);
  const list = el('ul', { class: 'cms-list' }), stats = el('p', { class: 'cms-stats', 'aria-live': 'polite' }), count = el('span', { class: 'cms-count' });
  root.append(el('section', { class: 'cms-panel' }, el('div', { class: 'cms-panel-head' }, el('h2', { text: 'Промоции' })), el('p', { class: 'admin-hint', text: 'Промоциите се изчисляват по календарната дата в София. Началната и крайната дата са включени.' }), stats, el('div', { class: 'cms-filters' }, field('Търсене', q), field('Състояние на промоцията', st), count), list));
  const NAME = { active: ['Активна', 'ok'], scheduled: ['Планирана', 'info'], expired: ['Изтекла', 'muted'], none: ['Без намаление', 'muted'] }, ORDER = { active: 0, scheduled: 1, expired: 2, none: 3 };
  const draw = () => {
    Object.assign(QF, { q: q.value, status: st.value });
    const all = AstexData.products().filter(m => !m.archived), t = AstexData.norm(QF.q);
    const rows = all.filter(m => (QF.status === 'all' || m.pr.status === QF.status) && (!t || AstexData.norm(m.name + ' ' + m.id).includes(t))).sort((a, b) => ORDER[a.pr.status] - ORDER[b.pr.status] || a.name.localeCompare(b.name, 'bg'));
    stats.textContent = 'Активни: ' + all.filter(m => m.pr.status === 'active').length + ' · Планирани: ' + all.filter(m => m.pr.status === 'scheduled').length + ' · Изтекли: ' + all.filter(m => m.pr.status === 'expired').length;
    count.textContent = rows.length + (rows.length === 1 ? ' продукт' : ' продукта'); list.textContent = '';
    rows.forEach(m => { const d = m.discount, pr = m.pr, [lab, kind] = NAME[pr.status];
      const detail = d.on && d.value ? (d.kind === 'amount' ? eur(d.value) : (d.value / 100) + '%') + ' · ' + (d.start || 'Веднага') + ' – ' + (d.end || 'Без краен срок') : 'Основна цена ' + eur(pr.regular);
      list.append(el('li', { class: 'cms-row' }, AstexData.thumb(m), el('div', { class: 'cms-identity' }, el('strong', { text: m.name }), el('small', { text: m.id + ' · ' + m.catName })), el('div', { class: 'cms-rule' }, chip(lab, kind), el('span', { text: detail }), pr.status === 'active' ? el('strong', { text: eur(pr.selling) }) : null), btn('Настрой промоция', { kind: 'secondary', onClick: () => AstexProductEditor.open({ id: m.id, startTab: 'prices' }) }))); });
    if (!rows.length) list.append(el('li', { class: 'cms-empty' }, el('strong', { text: 'Няма продукти.' })));
  };
  q.addEventListener('input', AstexData.debounce(draw)); st.addEventListener('change', draw); draw();
}

/* ---------- shell ---------- */
Object.assign(AstexTabs, { products: { title: 'Продукти', render: renderProducts }, categories: { title: 'Категории', render: renderCategories }, home: { title: 'Начална страница', render: renderHome }, promotions: { title: 'Промоции', render: renderPromotions } });
const ORDER = ['products', 'categories', 'home', 'promotions', 'packs', 'orders', 'requests'];
const params = new URLSearchParams(location.search), tab = ORDER.includes(params.get('tab')) ? params.get('tab') : 'products';
document.getElementById('toolbar').replaceWith(AstexUI.toolbar('manage'));
const nav = document.getElementById('tabs'), main = document.getElementById('cms-root');
ORDER.forEach(id => { const t = AstexTabs[id], n = t.badge ? t.badge() : 0; nav.append(el('a', { href: 'manage.html?tab=' + id, 'aria-current': id === tab ? 'page' : null }, t.title, n ? el('span', { class: 'bubble', 'aria-label': n + ' нови', text: n }) : null)); });
AstexTabs[tab].render(main);
window.addEventListener('storage', e => { if (e.key && e.key.startsWith('astex-') && !e.key.startsWith('astex-admin-session') && !document.querySelector('.cms-banner')) main.before(el('div', { class: 'cms-banner', role: 'status' }, el('span', { text: 'Данните са променени в друг раздел. Презаредете.' }), btn('Презареди', { kind: 'secondary', onClick: () => location.reload() }))); });
AstexUI.showFeedback();
const edit = params.get('edit');
if (edit && tab === 'products') AstexProductEditor.open({ id: edit });
if (edit && tab === 'categories') AstexCategoryEditor.open({ id: edit });
})();
