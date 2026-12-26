/* Packs tab: structured model behind the "Готови пакети" cards. */
(function (root) {
'use strict';
const { el, field, input, textarea, btn, iconBtn, chip, grid, modal, confirmDialog } = AstexUI;
const models = () => CMS.project(AstexData.base(), AstexData.state()).PACK_MODELS;

async function edit(id, mode = 'edit') {
  const all = models(); let m;
  if (mode === 'new') { const n = Math.max(0, ...all.map(p => +(/(\d+)$/.exec(p.id) || [0, 0])[1])) + 1; m = { id: 'pack-' + n, name: '', title: '', seats: '', image: { src: 'assets/office.png', alt: 'Офис оборудване' }, items: [''], note: 'Цена според избраната конфигурация', cta: 'Поискай оферта за пакета', hidden: false }; }
  else { m = CMS.clone(all.find(p => p.id === id)); if (mode === 'duplicate') { const n = Math.max(...all.map(p => +(/(\d+)$/.exec(p.id) || [0, 0])[1])) + 1; m.id = 'pack-' + n; m.name += ' (копие)'; } }
  let picker;
  return modal({
    title: mode === 'new' ? 'Нов пакет' : mode === 'duplicate' ? 'Дублиране на пакет' : 'Редактиране на пакет', wide: true,
    body(form, ctx) {
      const f = {
        name: input({ value: m.name, maxLength: 100, 'data-field': 'name' }), title: input({ value: m.title, maxLength: 40, 'data-field': 'title' }), seats: input({ value: m.seats, maxLength: 60, 'data-field': 'seats' }),
        note: input({ value: m.note, maxLength: 120 }), cta: input({ value: m.cta, maxLength: 60 })
      };
      picker = AstexImages.imagePicker({ value: m.image, label: 'Снимка', lock: v => ctx.lock(v, 'Изчакайте обработката на изображението.') });
      const box = el('div', { class: 'admin-tab-panel' });
      const draw = () => {
        box.textContent = '';
        m.items.forEach((t, i) => { const inp = input({ value: t, maxLength: 160, 'aria-label': 'Точка ' + (i + 1), oninput: e => { m.items[i] = e.target.value; } }); box.append(el('div', { class: 'admin-spec-row' }, inp, iconBtn('up', 'Нагоре', () => { m.items = AstexData.moveItem(m.items, i, -1); ctx.touch(); draw(); }), iconBtn('down', 'Надолу', () => { m.items = AstexData.moveItem(m.items, i, 1); ctx.touch(); draw(); }), iconBtn('trash', 'Премахни', () => { m.items.splice(i, 1); ctx.touch(); draw(); }, 'danger'))); });
        box.append(btn('Добави точка', { kind: 'secondary', icon: 'plus', onClick: () => { if (m.items.length < 12) { m.items.push(''); ctx.touch(); draw(); } } }));
      };
      draw(); ctx.f = f;
      return el('div', { class: 'admin-tab-panel' }, grid(field('Име (за админ панела)', f.name), field('Заглавие в картата', f.title), field('Работни места', f.seats)), picker.el,
        el('h3', { text: 'Какво включва' }), box, grid(field('Бележка под списъка', f.note), field('Текст на бутона', f.cta)));
    },
    async onSave(form, ctx) {
      const f = ctx.f; Object.assign(m, { name: f.name.value.trim(), title: f.title.value.trim(), seats: f.seats.value.trim(), note: f.note.value.trim(), cta: f.cta.value.trim(), image: picker.get(), items: m.items.map(x => x.trim()).filter(Boolean) });
      const r = CMS.validatePack(m); if (!r.ok) { const e = new Error(r.message); e.field = r.field; throw e; }
      CMS.commit(s => { s.packs[m.id] = m; const order = s.packOrder || all_ids(); if (!order.includes(m.id)) order.push(m.id); s.packOrder = order; }, (mode === 'edit' ? 'Редактиран пакет: ' : 'Нов пакет: ') + m.name, { entity: 'pack', entityId: m.id });
      AstexUI.reload('Пакетът е запазен.'); return true;
    }
  });
}
const all_ids = () => models().map(p => p.id);
function render(root_) {
  const list = models(), panel = el('section', { class: 'cms-panel' });
  panel.append(el('div', { class: 'cms-panel-head' }, el('h2', { text: 'Готови пакети' }), el('div', { class: 'cms-actions' }, btn('Нов пакет', { kind: 'primary', icon: 'plus', onClick: () => edit(null, 'new') }))));
  const ul = el('ul', { class: 'cms-list' });
  list.forEach((p, i) => ul.append(el('li', { class: 'cms-row' }, AstexData.thumb(p), el('div', { class: 'cms-identity' }, el('strong', { text: p.name }), el('small', { text: p.seats + ' · ' + p.items.length + ' точки' })), chip(p.hidden ? 'Скрит' : 'Видим', p.hidden ? 'muted' : 'ok'),
    el('div', { class: 'cms-actions' }, iconBtn('up', 'Премести нагоре', () => reorder(i, -1)), iconBtn('down', 'Премести надолу', () => reorder(i, 1)), btn('Редактирай', { kind: 'secondary', icon: 'pencil', onClick: () => edit(p.id) }), btn('Дублирай', { kind: 'secondary', onClick: () => edit(p.id, 'duplicate') }), btn(p.hidden ? 'Покажи' : 'Скрий', { kind: p.hidden ? 'secondary' : 'danger', onClick: () => toggle(p) })))));
  panel.append(list.length ? ul : el('p', { class: 'cms-empty', text: 'Няма пакети.' }));
  root_.append(panel);
}
function reorder(i, d) { const ids = AstexData.moveItem(all_ids(), i, d); CMS.commit(s => { s.packOrder = ids; }, 'Подредба на пакетите', { entity: 'pack' }); AstexUI.reload('Подредбата е запазена.'); }
function toggle(p) { CMS.commit(s => { s.packs[p.id] = Object.assign({}, s.packs[p.id] || p, { hidden: !p.hidden }); if (!s.packOrder) s.packOrder = all_ids(); }, (p.hidden ? 'Показан пакет: ' : 'Скрит пакет: ') + p.name, { entity: 'pack', entityId: p.id }); AstexUI.reload(p.hidden ? 'Пакетът е видим.' : 'Пакетът е скрит.'); }
AstexTabs.packs = { title: 'Пакети', render };
})(window);
