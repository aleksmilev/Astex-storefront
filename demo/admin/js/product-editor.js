/* Product editor dialog: 5 tabs (basic data, image, prices, options, specs). */
(function (root) {
'use strict';
const { el, field, input, textarea, select, check, grid, section, btn, iconBtn, modal, confirmDialog, tabs, notice } = AstexUI;
const NO_DISC = { on: false, kind: 'percent', value: 0, display: 'percent', start: '', end: '' };
const pctText = v => String(v / 100).replace('.', ','), moneyText = c => CMS.fromCents(c);

function nextSku(ids) {
  const nums = ids.map(i => /^AX-(\d+)$/.exec(i)).filter(Boolean).map(x => +x[1]);
  return 'AX-' + (Math.max(2000, ...nums) + 1);
}
function copySku(id, ids) {
  const lower = ids.map(x => x.toLowerCase()); let c = id + '-COPY', n = 2;
  while (lower.includes(c.toLowerCase())) c = id + '-COPY-' + n++;
  return c;
}

async function open({ id, mode = 'edit', startTab = 'basic' }) {
  const ids = AstexData.allIds(), cats = AstexData.categories();
  let m, originalId = null, expectUpdatedAt = '';
  if (mode === 'new') {
    m = { id: nextSku(ids), name: '', brand: '', category: (cats.find(c => !c.archived && !c.page) || cats[0]).id, specs: [{ value: '' }], description: '', warranty: '', stock: true, priceCents: 0, discount: CMS.clone(NO_DISC), options: [], image: { src: '', alt: '' }, archived: false, isNew: true };
  } else {
    const cur = AstexData.product(id); if (!cur) { notice('Продуктът не е намерен.', 'bad'); return null; }
    m = CMS.clone(cur); for (const k of ['pr', 'catName', 'overridden', 'legacyPromo']) delete m[k];
    if (mode === 'duplicate') { m.name += ' (копие)'; m.id = copySku(m.id, ids); m.isNew = true; m.archived = false; }
    else { originalId = id; expectUpdatedAt = AstexData.state().products[id]?.updatedAt || ''; }
  }
  const title = mode === 'new' ? 'Нов продукт' : mode === 'duplicate' ? 'Дублиране на продукт' : 'Редактиране на продукт';
  const brands = [...new Set(AstexData.products().map(p => p.brand).filter(Boolean))].sort();
  const state = AstexData.state();
  const str = (v, o) => input(Object.assign({ value: v ?? '' }, o));
  let picker;

  return modal({
    title, wide: true,
    body(form, ctx) {
      const bind = (node, fn) => { node.addEventListener('input', () => fn(node.value)); node.addEventListener('change', () => fn(node.value)); return node; };
      /* --- basic --- */
      const nameI = bind(str(m.name, { maxLength: 220 }), v => { m.name = v; }), idI = bind(str(m.id, { maxLength: 80, disabled: mode === 'edit' }), v => { m.id = v.trim(); });
      const brandI = bind(str(m.brand, { maxLength: 60, list: 'brand-list' }), v => { m.brand = v; });
      const catS = bind(select(cats.filter(c => !c.page).map(c => [c.id, c.name + (c.archived ? ' (архив)' : '')]), m.category), v => { m.category = v; });
      const stockS = bind(select([['1', 'В наличност'], ['0', 'По заявка']], m.stock ? '1' : '0'), v => { m.stock = v === '1'; });
      const warrI = bind(str(m.warranty, { maxLength: 60 }), v => { m.warranty = v; }), descT = bind(textarea({ rows: 6, value: m.description, maxLength: 12000 }), v => { m.description = v; });
      [nameI, idI, brandI, catS, descT].forEach((n, i) => n.setAttribute('data-field', ['name', 'id', 'brand', 'category', 'description'][i]));
      const basic = [grid(field('Име на продукта', nameI), field('Код / SKU', idI, { hint: mode === 'edit' ? 'Кодът на съществуващ продукт не се променя.' : '' }), field('Марка', brandI), field('Основна категория', catS), field('Наличност', stockS), field('Гаранция', warrI)),
        el('datalist', { id: 'brand-list' }, brands.map(b => el('option', { value: b }))), field('Пълно описание', descT, { full: true })];
      /* --- image --- */
      picker = AstexImages.imagePicker({ value: m.image, label: 'Основно изображение', lock: v => ctx.lock(v, 'Изчакайте обработката на изображението.'), onChange: () => ctx.touch() });
      const images = [picker.el, el('p', { class: 'admin-hint', text: 'Галерията не се поддържа от витрината: показва се само основното изображение.' })];
      /* --- prices --- */
      const d = m.discount = Object.assign({}, NO_DISC, m.discount);
      const priceI = bind(str(moneyText(m.priceCents), { inputMode: 'decimal' }), v => { const c = CMS.toCents(v); m.priceCents = Number.isNaN(c) ? NaN : c; refresh(); }); priceI.setAttribute('data-field', 'priceCents');
      const vatLine = el('p', { class: 'admin-hint' });
      const onC = check('Настроено намаление', d.on, { onchange: e => { d.on = e.target.checked; discBox.hidden = !d.on; refresh(); } });
      const kindS = bind(select([['percent', 'Процент (%)'], ['amount', 'Фиксирана сума (€)']], d.kind), v => { d.kind = v; valI.value = ''; d.value = 0; refresh(); });
      const valI = bind(str(d.value ? (d.kind === 'percent' ? pctText(d.value) : moneyText(d.value)) : '', { inputMode: 'decimal' }), v => { const n = d.kind === 'percent' ? Math.round(Number(String(v).replace(',', '.')) * 100) : CMS.toCents(v); d.value = Number.isFinite(n) ? n : NaN; refresh(); });
      valI.setAttribute('data-field', 'discount.value');
      const dispS = bind(select([['percent', 'Процент (−15%)'], ['amount', 'Сума (−10,00 €)']], d.display), v => { d.display = v; refresh(); });
      const startI = bind(str(d.start, { type: 'date' }), v => { d.start = v; refresh(); }), endI = bind(str(d.end, { type: 'date' }), v => { d.end = v; refresh(); });
      startI.setAttribute('data-field', 'discount.start'); endI.setAttribute('data-field', 'discount.end');
      const prev = el('div', { class: 'admin-price-preview', 'aria-live': 'polite' });
      const discBox = el('div', { class: 'admin-modal-section', hidden: !d.on }, grid(field('Начин на изчисляване', kindS), field('Стойност на намалението', valI), field('Показване на етикета', dispS), field('Начална дата', startI, { hint: 'Празно = веднага' }), field('Крайна дата', endI, { hint: 'Празно = без крайна дата' })), prev);
      function refresh() {
        const ok = Number.isFinite(m.priceCents) && (!d.on || Number.isFinite(d.value));
        vatLine.textContent = Number.isFinite(m.priceCents) ? 'С ДДС: ' + CMS.eur(Math.round(m.priceCents * CMS.VAT_RATE)) : '';
        prev.textContent = ''; if (!ok) return;
        const pr = CMS.pricing(Object.assign({}, m, { discount: d }));
        const cap = pr.status === 'scheduled' ? 'Планирана промоция · от ' + d.start : pr.status === 'expired' ? 'Изтекла промоция · до ' + d.end : pr.status === 'active' ? 'Активна промоция' : 'Няма активно намаление';
        prev.append(el('span', { class: 'admin-hint', text: cap }), el('span', { class: 'now', text: CMS.eur(pr.status === 'active' ? pr.selling : m.priceCents) }));
        if (pr.status === 'active') prev.append(el('s', { text: CMS.eur(pr.regular) }), el('span', { text: 'Етикет: ' + pr.badge + ' · Спестявате ' + CMS.eur(pr.savings) }));
      }
      const tiers = el('table', { class: 'admin-table-simple' }, el('tbody', {}, CMS.TIERS.slice().reverse().map(([q, f]) => el('tr', {}, el('th', { text: q + '+ бр.' }), el('td', { text: '−' + Math.round((1 - f) * 100) + ' %' })))));
      const prices = [el('p', { class: 'admin-hint', text: 'Цените се въвеждат без ДДС. Намалението се прилага върху основната цена.' }), grid(field('Цена без ДДС (€)', priceI)), vatLine, section('Отстъпки за количество (автоматични)', tiers), onC.el, discBox];
      refresh();
      /* --- options --- */
      const optBox = el('div', { class: 'admin-tab-panel' });
      const renderOptions = () => {
        optBox.textContent = '';
        m.options.forEach((g, gi) => {
          const lab = bind(str(g.label, { maxLength: 60 }), v => { g.label = v; }); lab.setAttribute('data-field', 'options.' + gi + '.label'); lab.name = 'og' + gi;
          const rows = g.choices.map((c, ci) => {
            const cl = bind(str(c.label, { maxLength: 60 }), v => { c.label = v; }), ce = bind(str(moneyText(c.extraCents), { inputMode: 'decimal' }), v => { const n = CMS.toCents(v); c.extraCents = Number.isNaN(n) ? NaN : n; });
            cl.setAttribute('data-field', 'options.' + gi + '.choices.' + ci + '.label'); ce.setAttribute('data-field', 'options.' + gi + '.choices.' + ci + '.extra');
            return el('div', { class: 'admin-inline-row' }, field(ci === 0 ? 'Избор (по подразбиране)' : 'Избор', cl), field('Доплащане без ДДС (€)', ce), iconBtn('trash', 'Премахни избор', () => { g.choices.splice(ci, 1); ctx.touch(); renderOptions(); }, 'danger'));
          });
          optBox.append(el('div', { class: 'admin-card' }, el('div', { class: 'admin-card-head' }, el('h4', { text: 'Група ' + (gi + 1) }), iconBtn('trash', 'Премахни група', async () => { if (await confirmDialog({ title: 'Премахване на група', message: 'Групата опции ще бъде премахната от продукта.', confirm: 'Премахни', danger: true })) { m.options.splice(gi, 1); ctx.touch(); renderOptions(); } }, 'danger')),
            field('Име на групата', lab), rows, btn('Добави избор', { kind: 'secondary', icon: 'plus', onClick: () => { if (g.choices.length < 10) { g.choices.push({ label: '', extraCents: 0 }); ctx.touch(); renderOptions(); } } })));
        });
        optBox.append(btn('Добави група', { kind: 'secondary', icon: 'plus', onClick: () => { if (m.options.length < 6) { m.options.push({ label: '', choices: [{ label: '', extraCents: 0 }] }); ctx.touch(); renderOptions(); } } }));
      };
      renderOptions();
      const options = [el('p', { class: 'admin-hint', text: 'Опциите се показват на страницата на продукта и се добавят към цената преди отстъпката за количество. Първият избор е по подразбиране.' }), optBox];
      /* --- specs --- */
      const specBox = el('div', { class: 'admin-tab-panel' });
      const renderSpecs = () => {
        specBox.textContent = '';
        m.specs.forEach((s, i) => {
          const v = bind(str(s.value, { maxLength: 400, 'aria-label': 'Характеристика ' + (i + 1) }), x => { s.value = x; }); v.setAttribute('data-field', 'specs.' + i + '.value');
          specBox.append(el('div', { class: 'admin-spec-row' }, v, iconBtn('up', 'Нагоре', () => { m.specs = AstexData.moveItem(m.specs, i, -1); ctx.touch(); renderSpecs(); }), iconBtn('down', 'Надолу', () => { m.specs = AstexData.moveItem(m.specs, i, 1); ctx.touch(); renderSpecs(); }), iconBtn('trash', 'Премахни', () => { m.specs.splice(i, 1); ctx.touch(); renderSpecs(); }, 'danger')));
        });
        specBox.append(btn('Добави характеристика', { kind: 'secondary', icon: 'plus', onClick: () => { m.specs.push({ value: '' }); ctx.touch(); renderSpecs(); specBox.querySelectorAll('input')[m.specs.length - 1]?.focus(); } }));
      };
      renderSpecs();
      const specs = [el('p', { class: 'admin-hint', text: 'Редовете стават списък с характеристики на страницата на продукта и кратко описание в картата.' }), specBox];
      const t = tabs([['basic', 'Основни данни'], ['images', 'Изображения'], ['prices', 'Цени'], ['options', 'Опции'], ['specs', 'Характеристики']], { basic, images, prices, options, specs });
      ctx.selectTab = t.select; t.select(startTab);
      return t.el;
    },
    async onSave(form, ctx) {
      m.image = picker.get(); m.specs = m.specs.filter(s => s.value.trim());
      m.name = m.name.trim(); m.brand = m.brand.trim(); m.id = String(m.id).trim();
      if (!m.discount.on) m.discount = Object.assign({}, NO_DISC, { kind: m.discount.kind, display: m.discount.display });
      const r = CMS.validateProduct(m, { allIds: ids, originalId });
      if (!r.ok) { const err = new Error(r.message); err.tab = r.tab; err.field = r.field; throw err; }
      if (m.image.src && picker.original && m.image.src !== picker.original && !await confirmDialog({ title: 'Замяна на изображение', message: 'Новото изображение ще замени текущото при запазване на промените.', confirm: 'Замени изображението' })) throw new Error('Промените не са запазени.');
      const rec = CMS.clone(m); delete rec.pr; delete rec.catName; delete rec.overridden; rec.updatedAt = new Date().toISOString();
      if (rec.isNew === undefined) delete rec.isNew;
      AstexData.wrapCommit(() => CMS.commit(st => { st.products[m.id] = rec; }, (mode === 'new' ? 'Нов продукт: ' : mode === 'duplicate' ? 'Дублиран продукт: ' : 'Редактиран продукт: ') + m.name, { entity: 'product', entityId: m.id, expect: mode === 'edit' ? { path: ['products', m.id], updatedAt: expectUpdatedAt } : undefined }));
      AstexUI.reload('Продуктът е запазен.');
      return true;
    }
  });
}

async function setArchived(id, archived) {
  const p = AstexData.product(id);
  const go = async () => {
    CMS.commit(st => {
      st.products[id] = Object.assign(st.products[id] || {}, { archived, updatedAt: new Date().toISOString() });
      if (archived && st.home) for (const k of ['featured', 'popular']) if (Array.isArray(st.home[k])) st.home[k] = st.home[k].filter(x => x !== id);
    }, (archived ? 'Архивиран продукт: ' : 'Възстановен продукт: ') + p.name, { entity: 'product', entityId: id });
    AstexUI.reload(archived ? 'Продуктът е архивиран.' : 'Продуктът е възстановен.');
  };
  if (!archived) return go();
  if (await confirmDialog({ title: 'Архивиране на продукт', message: 'Продуктът ще бъде скрит от витрината и от препоръчаните списъци. Данните се запазват.', confirm: 'Архивирай', danger: true })) return go();
}
root.AstexProductEditor = { open, setArchived };
})(window);
