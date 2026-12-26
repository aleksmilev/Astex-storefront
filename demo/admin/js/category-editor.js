/* Category editor: name, menu group, description, image and the product checklist (a product has exactly one category). */
(function (root) {
'use strict';
const { el, field, input, textarea, select, modal, confirmDialog, grid, section, notice } = AstexUI;

async function open({ id } = {}) {
  const st = AstexData.state(), cats = AstexData.categories(), groups = CMS.groupList(st), isNew = !id;
  const cur = isNew ? { id: 'cat-' + Date.now().toString(36), name: '', group: groups[0].id, description: '', image: null, archived: false, isNew: true } : CMS.clone(cats.find(c => c.id === id));
  const prods = AstexData.products().sort((a, b) => a.name.localeCompare(b.name, 'bg'));
  const chosen = new Set(prods.filter(p => p.category === cur.id).map(p => p.id)), own = new Set(chosen);
  let picker;
  return modal({
    title: isNew ? 'Нова категория' : 'Редактиране на категория', wide: true,
    body(form, ctx) {
      const nameI = input({ value: cur.name, maxLength: 100 }), grpS = select(groups.map(g => [g.id, g.name]), cur.group), descT = textarea({ rows: 3, value: cur.description || '', maxLength: 1200 });
      nameI.setAttribute('data-field', 'name');
      picker = AstexImages.imagePicker({ value: cur.image || { src: '', alt: '' }, label: 'Изображение (по избор)', lock: v => ctx.lock(v, 'Изчакайте обработката на изображението.') });
      ctx.fields = { nameI, grpS, descT };
      const parts = [grid(field('Име на категорията', nameI, { hint: 'Името е част от адреса на категорията във витрината.' }), field('Група в менюто', grpS)), field('Описание', descT, { hint: 'Пази се за списъка с категории; страницата на категорията не показва въведение.' }), picker.el];
      if (!cur.page) {
        const q = input({ type: 'search', placeholder: 'Търсене по продукт или код…', 'aria-label': 'Търсене по продукт или код' }), count = el('span', { class: 'admin-hint', 'aria-live': 'polite' });
        const list = el('div', { class: 'admin-checklist' });
        const draw = () => {
          const t = AstexData.norm(q.value); list.textContent = '';
          const rows = prods.filter(p => !t || AstexData.norm(p.name + ' ' + p.id).includes(t)).sort((a, b) => (chosen.has(b.id) - chosen.has(a.id)) || a.name.localeCompare(b.name, 'bg'));
          for (const p of rows) {
            const cb = el('input', { type: 'checkbox', checked: chosen.has(p.id), disabled: own.has(p.id), 'aria-label': p.name, onchange: e => { e.target.checked ? chosen.add(p.id) : chosen.delete(p.id); count.textContent = chosen.size + ' избрани'; ctx.touch(); } });
            list.append(el('label', {}, cb, AstexData.thumb(p), el('span', {}, el('strong', { text: p.name }), el('br'), el('small', { class: 'admin-hint', text: p.id + (p.archived ? ' · Архивиран' : '') + (!own.has(p.id) && p.category !== cur.id ? ' · Преместване от „' + p.catName + '“' : '') }))));
          }
          count.textContent = chosen.size + ' избрани';
        };
        q.addEventListener('input', AstexData.debounce(draw)); draw();
        parts.push(section('Продукти в категорията', el('div', { class: 'cms-filters' }, field('Търсене', q), count), list, el('p', { class: 'admin-hint', text: 'Всеки продукт е в точно една категория: избраните тук продукти се преместват. Продукт на тази категория се премества, като го изберете в друга категория.' })));
      }
      return el('div', { class: 'admin-tab-panel' }, parts);
    },
    async onSave(form, ctx) {
      const { nameI, grpS, descT } = ctx.fields, next = Object.assign({}, cur, { name: nameI.value.trim(), group: grpS.value, description: descT.value.trim(), image: picker.get().src ? picker.get() : null });
      const r = CMS.validateCategory(next, cats, cur.id);
      if (!r.ok) { const e = new Error(r.message); e.field = r.field; throw e; }
      const now = new Date().toISOString(), moved = [...chosen].filter(pid => !own.has(pid));
      CMS.commit(s => {
        s.categories[cur.id] = Object.assign({}, s.categories[cur.id] || {}, { id: cur.id, name: next.name, group: next.group, description: next.description, image: next.image, archived: !!cur.archived, page: cur.page || '', updatedAt: now });
        if (isNew) { const order = (s.categoryOrder.length ? s.categoryOrder : cats.map(c => c.id)).slice(); order.push(cur.id); s.categoryOrder = order; }
        for (const pid of moved) s.products[pid] = Object.assign(s.products[pid] || {}, { category: cur.id, updatedAt: now });
      }, (isNew ? 'Нова категория: ' : 'Редактирана категория: ') + next.name, { entity: 'category', entityId: cur.id });
      AstexUI.reload('Категорията е запазена.'); return true;
    }
  });
}
async function setArchived(id, archived) {
  const c = AstexData.categories().find(x => x.id === id);
  const go = () => { CMS.commit(s => { s.categories[id] = Object.assign(s.categories[id] || {}, { archived, updatedAt: new Date().toISOString() }); }, (archived ? 'Архивирана категория: ' : 'Възстановена категория: ') + c.name, { entity: 'category', entityId: id }); AstexUI.reload(archived ? 'Категорията е архивирана.' : 'Категорията е възстановена.'); };
  if (!archived) return go();
  if (await confirmDialog({ title: 'Архивиране на категория', message: 'Категорията и нейните продукти ще бъдат скрити от менюто и витрината. Данните се запазват.', confirm: 'Архивирай', danger: true })) go();
}
root.AstexCategoryEditor = { open, setArchived };
})(window);
