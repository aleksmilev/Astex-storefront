/* Orders tab: filters, table, detail dialog (status / shipment / payment / note / history). */
(function (root) {
'use strict';
const { el, field, input, textarea, select, check, btn, chip, grid, section, modal, notice } = AstexUI;
const PAGE = 20, F = { q: '', status: 'placed', from: '', to: '', page: 1 };
const fmt = CMS.fmtDateTime, eur = CMS.eur, statusChip = s => chip(CMS.ORDER_STATUS[s] || s, 'order-status-' + s);
const phoneLink = p => p ? el('a', { href: 'tel:' + p.replace(/[^\d+]/g, ''), text: p, 'aria-label': 'Обади се на ' + p }) : '—';
const mailLink = e => e ? el('a', { href: 'mailto:' + e, text: e, 'aria-label': 'Изпрати имейл до ' + e }) : '—';
const save = rows => { try { CMS.wr('orders', rows); } catch (e) { throw new Error(CMS.STR.quota); } };

function filtered() {
  return AstexData.orders().filter(o => (!F.status || o.status === F.status) && CMS.searchOrder(o, F.q) && CMS.inDateRange(o.createdAt, F.from, F.to)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
function openOrder(id, refresh) {
  const o = AstexData.orders().find(x => x.id === id), opened = o.updatedAt, a = o.admin;
  const st = select(Object.entries(CMS.ORDER_STATUS), o.status), ship = input({ value: a.shipmentRef || '', maxLength: 120 }), prof = input({ value: a.proforma || '', maxLength: 40 });
  const paid = check('Платена', a.paid), paidOn = input({ type: 'date', value: a.paidOn || '' }), note = textarea({ rows: 3, value: a.note || '', maxLength: 2000 });
  const paidField = field('Платена на', paidOn); paidField.hidden = !a.paid; paid.input.addEventListener('change', () => { paidField.hidden = !paid.input.checked; if (paid.input.checked && !paidOn.value) paidOn.value = CMS.sofiaToday(); });
  return modal({
    title: 'Поръчка #' + o.id, description: 'Получена на ' + fmt(o.createdAt), wide: true,
    foot: btn('Печат', { kind: 'secondary', onClick: () => printOrder(o) }),
    body() {
      const items = o.items.length ? el('div', {}, el('table', { class: 'admin-items-table' }, el('thead', {}, el('tr', {}, ['Продукт', 'Опции', 'Брой', 'Ед. цена без ДДС', 'Стойност'].map((h, i) => el('th', { class: i > 1 ? 'num' : '', text: h })))),
        el('tbody', {}, o.items.map(i => el('tr', {}, el('td', {}, el('strong', { text: i.name }), el('br'), el('small', { text: i.code })), el('td', { text: i.options.map(x => x.label + ': ' + x.choice).join(', ') || '—' }), el('td', { class: 'num', text: i.qty + ' бр.' }), el('td', { class: 'num', text: eur(i.unitCents) }), el('td', { class: 'num', text: eur(i.lineCents) }))))),
        el('div', { class: 'admin-totals' }, [['Стоки без ДДС', o.totals.subtotalCents], ['Доставка', o.totals.shippingCents], ['ДДС 20 %', o.totals.vatCents]].map(([l, v]) => el('div', {}, el('span', { text: l }), el('span', { text: eur(v) }))), el('div', { class: 'grand' }, el('span', { text: 'Общо с ДДС' }), el('span', { text: eur(o.totals.totalCents) })))) : el('p', { class: 'admin-hint', text: 'Стара поръчка без артикули (създадена преди подробния запис на поръчките). Обща стойност: ' + eur(o.totals.totalCents) + '.' });
      const ro = (l, v, full) => el('div', { class: 'admin-field' + (full ? ' full' : '') }, el('span', { class: 'lbl', text: l }), el('div', {}, v));
      const c = o.customer, d = o.delivery;
      return el('div', { class: 'admin-tab-panel' },
        section('Поръчани артикули', items),
        section('Данни от клиента', grid(ro('Име', c.name || '—'), ro('Фирма', c.company || '—'), ro('Телефон', phoneLink(c.phone)), ro('Имейл', mailLink(c.email)), ro('Доставка', (d.method === 'pickup' ? 'Вземане от офис' : 'Доставка до адрес') + (d.city ? ', ' + d.city : '')), ro('Адрес', d.address || '—'), ro('Клиентски профил', c.accountEmail || 'Гост'), c.eik ? ro('ЕИК', c.eik) : null, d.notes ? ro('Допълнителна информация', d.notes, true) : null)),
        section('Обработка на поръчката', grid(field('Статус', st), field('Номер на пратка (по желание)', ship), field('Проформа №', prof), paid.el, paidField), field('Вътрешна бележка', note, { hint: 'Вижда се само от администратора.' })),
        section('История', el('ul', { class: 'admin-history' }, o.events.slice().reverse().map(ev => el('li', { text: fmt(ev.t) + ' · ' + ev.by + ' · ' + evText(ev) })))));
    },
    async onSave() {
      if (note.value.length > 2000) throw new Error('„Вътрешна бележка“ е твърде дълго.');
      const rows = AstexData.orders(), cur = rows.find(x => x.id === id);
      if (!cur || cur.updatedAt !== opened) throw AstexData.conflictError();
      const by = CMS.adminUser()?.name || 'Админ', now = new Date().toISOString(), ev = [];
      if (st.value !== cur.status) ev.push({ t: now, type: 'status', from: cur.status, to: st.value, by });
      if (note.value !== (cur.admin.note || '')) ev.push({ t: now, type: 'note', from: '', to: 'Бележката е променена', by });
      if (ship.value !== (cur.admin.shipmentRef || '')) ev.push({ t: now, type: 'shipment', from: '', to: ship.value || '—', by });
      if (paid.input.checked !== !!cur.admin.paid) ev.push({ t: now, type: 'payment', from: '', to: paid.input.checked ? 'Платена' : 'Неплатена', by });
      Object.assign(cur, { status: st.value, updatedAt: now }); Object.assign(cur.admin, { note: note.value, shipmentRef: ship.value.trim(), proforma: prof.value.trim(), paid: paid.input.checked, paidOn: paid.input.checked ? paidOn.value : '' }); cur.events.push(...ev);
      save(rows);
      if (ev.some(e => e.type === 'status')) CMS.audit({ action: 'order', entity: 'order', entityId: id, summary: 'Поръчка #' + id + ': ' + CMS.ORDER_STATUS[o.status] + ' → ' + CMS.ORDER_STATUS[st.value] });
      else CMS.audit({ action: 'order', entity: 'order', entityId: id, summary: 'Обновена поръчка #' + id });
      notice('Поръчката е обновена.'); refresh(); return true;
    }
  });
}
const evText = ev => ev.type === 'status' ? (ev.from ? CMS.ORDER_STATUS[ev.from] + ' → ' : '') + CMS.ORDER_STATUS[ev.to] : ev.type === 'shipment' ? 'Пратка: ' + ev.to : ev.to;
function printOrder(o) {
  const w = window.open('', '_blank'); if (!w) { notice('Разрешете изскачащите прозорци за печат.', 'bad'); return; }
  const e = CMS.esc, rows = o.items.map(i => '<tr><td>' + e(i.name) + '<br><small>' + e(i.code) + '</small></td><td>' + e(i.options.map(x => x.choice).join(', ')) + '</td><td>' + i.qty + '</td><td>' + e(eur(i.unitCents)) + '</td><td>' + e(eur(i.lineCents)) + '</td></tr>').join('');
  w.document.write('<!doctype html><meta charset="utf-8"><title>Поръчка ' + e(o.id) + '</title><style>body{font:14px system-ui;margin:30px}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ccc;padding:6px;text-align:left}</style><h1>Поръчка #' + e(o.id) + '</h1><p>' + e(fmt(o.createdAt)) + '<br>' + e(o.customer.name) + (o.customer.company ? ', ' + e(o.customer.company) : '') + '<br>' + e(o.customer.phone) + ' · ' + e(o.customer.email) + '<br>' + e(o.delivery.city) + ' ' + e(o.delivery.address) + '</p><table><tr><th>Продукт</th><th>Опции</th><th>Брой</th><th>Ед. цена без ДДС</th><th>Стойност</th></tr>' + rows + '</table><p>Стоки: ' + e(eur(o.totals.subtotalCents)) + ' · Доставка: ' + e(eur(o.totals.shippingCents)) + ' · ДДС: ' + e(eur(o.totals.vatCents)) + '<br><strong>Общо с ДДС: ' + e(eur(o.totals.totalCents)) + '</strong></p>');
  w.document.close(); w.focus(); w.print();
}
function csv(rows) {
  const cell = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const lines = [['Номер', 'Дата', 'Клиент', 'Фирма', 'Имейл', 'Телефон', 'Артикули', 'Общо с ДДС', 'Статус'].map(cell).join(';')];
  for (const o of rows) lines.push([o.id, fmt(o.createdAt), o.customer.name, o.customer.company, o.customer.email, o.customer.phone, CMS.orderQty(o), (o.totals.totalCents / 100).toFixed(2).replace('.', ','), CMS.ORDER_STATUS[o.status]].map(cell).join(';'));
  const a = el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })), download: 'porachki-' + CMS.sofiaToday() + '.csv' }); document.body.append(a); a.click(); a.remove();
}
let refresh = () => {};
function render(root_) {
  const q = input({ type: 'search', value: F.q, placeholder: 'Номер, име, телефон, имейл, продукт…' }), st = select([['', 'Всички'], ...Object.entries(CMS.ORDER_STATUS)], F.status), from = input({ type: 'date', value: F.from }), to = input({ type: 'date', value: F.to });
  const count = el('span', { class: 'cms-count', 'aria-live': 'polite' }), body = el('div');
  const clear = btn('Изчисти', { kind: 'secondary', onClick: () => { Object.assign(F, { q: '', status: '', from: '', to: '', page: 1 }); q.value = from.value = to.value = ''; st.value = ''; draw(); } });
  const dev = new URLSearchParams(location.search).has('dev') ? btn('Зареди примерни данни', { kind: 'secondary', onClick: () => { seed(); AstexUI.reload('Примерните данни са заредени.'); } }) : null;
  root_.append(el('section', { class: 'cms-panel' }, el('div', { class: 'cms-panel-head' }, el('h2', { text: 'Поръчки' }), el('div', { class: 'cms-actions' }, dev, btn('Експорт CSV', { kind: 'secondary', onClick: () => csv(filtered()) }), btn('Обнови', { kind: 'secondary', icon: 'refresh', onClick: () => draw() }))),
    el('div', { class: 'cms-filters' }, field('Търсене на поръчка', q), field('Статус', st), field('От дата', from), field('До дата', to), clear, count), body));
  function draw() {
    Object.assign(F, { q: q.value, status: st.value, from: from.value, to: to.value });
    const rows = filtered(), pages = Math.max(1, Math.ceil(rows.length / PAGE)); F.page = Math.min(F.page, pages);
    count.textContent = rows.length + (rows.length === 1 ? ' поръчка' : ' поръчки'); body.textContent = '';
    if (!rows.length) { body.append(el('div', { class: 'cms-orders-empty' }, el('strong', { text: F.status === 'placed' && !F.q && !F.from && !F.to ? 'Няма нови поръчки.' : 'Няма поръчки по избраните филтри.' }), el('p', { text: 'Променете филтрите или обновете списъка.' }))); return; }
    const page = rows.slice((F.page - 1) * PAGE, F.page * PAGE), td = (l, ...k) => el('td', { 'data-label': l }, k);
    body.append(el('table', { class: 'cms-orders-table' }, el('thead', {}, el('tr', {}, ['Номер', 'Дата', 'Клиент', 'Артикули', 'Обща стойност', 'Статус', 'Действие'].map(h => el('th', { scope: 'col', text: h })))),
      el('tbody', {}, page.map(o => el('tr', {}, td('Номер', el('strong', { text: '#' + o.id })), td('Дата', fmt(o.createdAt)), td('Клиент', el('span', {}, o.customer.name || o.customer.email || '—', el('small', { text: [o.customer.company, o.customer.phone, o.customer.email].filter(Boolean).join(' · ') }))), td('Артикули', el('span', {}, CMS.orderQty(o) + ' бр.', el('small', { text: o.delivery.city || '' }))), td('Обща стойност', eur(o.totals.totalCents)), td('Статус', statusChip(o.status)), td('Действие', btn('Редактирай', { kind: 'secondary', icon: 'pencil', onClick: () => openOrder(o.id, draw) })))))));
    if (pages > 1) body.append(el('div', { class: 'cms-orders-pagination' }, btn('Предишна', { kind: 'secondary', disabled: F.page <= 1, onClick: () => { F.page--; draw(); } }), el('span', { text: F.page + ' / ' + pages }), btn('Следваща', { kind: 'secondary', disabled: F.page >= pages, onClick: () => { F.page++; draw(); } })));
  }
  const dd = AstexData.debounce(() => { F.page = 1; draw(); });
  q.addEventListener('input', dd); [st, from, to].forEach(x => x.addEventListener('change', () => { F.page = 1; draw(); }));
  refresh = draw; draw();
}
/* dev: 12 varied orders + 5 requests */
function seed() {
  const P = id => CATALOG.find(p => p.id === id), now = Date.now(), names = [['Иван Петров', 'Петров ЕООД', '0888 123 456'], ['Мария Георгиева', '', '0899 222 333'], ['Георги Димитров', 'Дигитал ООД', '0877 555 010'], ['Елена Стоянова', 'Стоянова и Ко', '0888 765 432']];
  const statuses = ['placed', 'placed', 'placed', 'confirmed', 'processing', 'processing', 'shipped', 'shipped', 'delivered', 'delivered', 'cancelled', 'placed'];
  const rows = AstexData.orders();
  statuses.forEach((s, i) => {
    const n = names[i % 4], p1 = P(['AX-1001', 'AX-1004', 'AX-1009', 'AX-1002'][i % 4]), p2 = P(['AX-1005', 'AX-1006', 'AX-1010'][i % 3]);
    const o = CMS.buildOrder({ lines: [{ id: p1.id, name: p1.name, price: p1.price, qty: 1 + i % 6, options: [], image: CMS.parseImg(p1.image).src }, { id: p2.id, name: p2.name, price: p2.price, qty: 1, options: [] }], customer: { name: n[0], company: n[1], email: 'client' + i + '@example.bg', phone: n[2], accountEmail: i % 3 === 0 ? 'client' + i + '@example.bg' : null }, delivery: { method: i % 5 === 4 ? 'pickup' : 'delivery', city: ['София', 'Пловдив', 'Варна', 'Бургас'][i % 4], address: 'ул. Примерна ' + (i + 1), notes: '' }, vatShown: i % 2 === 0, existing: rows, now: new Date(now - i * 86400e3 * 1.3) });
    o.status = s; o.events = [{ t: o.createdAt, type: 'status', from: '', to: 'placed', by: 'Система' }]; if (s !== 'placed') o.events.push({ t: o.createdAt, type: 'status', from: 'placed', to: s, by: 'Test Admin' });
    rows.push(o);
  });
  rows.push(...CMS.migrateOrders([{ id: 'AX-1234567', date: '20.12.2026', qty: 2, total: 312.5, customer: 'old@example.bg' }]));
  save(rows);
  const rq = CMS.rd('requests', []);
  const mk = (kind, f, extra) => rq.push(CMS.buildRequest(Object.assign({ kind, fields: f, existing: rq }, extra)));
  mk('quote', { name: 'Иван Петров', company: 'Петров ЕООД', email: 'i@p.bg', phone: '0888 123 456', message: 'Нужни са 10 работни места.' }, { items: [{ id: 'AX-1001', name: P('AX-1001').name, qty: 10, price: P('AX-1001').price }] });
  mk('quote', { name: 'Мария Георгиева', email: 'm@g.bg', phone: '0899 222 333', message: '' }, { items: [{ id: 'AX-1004', name: P('AX-1004').name, qty: 3, price: P('AX-1004').price }] });
  mk('website', { name: 'Дигитал ООД', company: 'Дигитал ООД', email: 'd@d.bg', phone: '', message: 'Онлайн магазин: нужен ни е сайт с каталог.' }, {});
  mk('question', { name: 'Елена Стоянова', email: 'e@s.bg', phone: '', message: 'Има ли го в черен цвят?' }, { productId: 'AX-1002' });
  mk('question', { name: 'Георги Димитров', email: 'g@d.bg', phone: '0877 555 010', message: 'Съвместим ли е с докинг станция Dell?' }, { productId: 'AX-1001' });
  CMS.wr('requests', rq);
}
AstexTabs.orders = { title: 'Поръчки', render, badge: () => AstexData.orders().filter(o => o.status === 'placed').length };
})(window);
