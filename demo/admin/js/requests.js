/* Requests tab: quote requests, website requests and product questions from the storefront forms. */
(function (root) {
'use strict';
const { el, field, input, textarea, select, btn, chip, grid, section, modal, notice } = AstexUI;
const PAGE = 20, F = { q: '', kind: '', status: 'new', from: '', to: '', page: 1 }, fmt = CMS.fmtDateTime, eur = CMS.eur;
const KIND_CLASS = { quote: 'info', website: 'ok', question: 'warn' }, ST_CLASS = { new: 'warn', processing: 'info', answered: 'ok', closed: 'muted' };
const save = rows => { try { CMS.wr('requests', rows); } catch (e) { throw new Error(CMS.STR.quota); } };
const phoneLink = p => p ? el('a', { href: 'tel:' + p.replace(/[^\d+]/g, ''), text: p, 'aria-label': 'Обади се на ' + p }) : '—';
const mailLink = e => e ? el('a', { href: 'mailto:' + e, text: e, 'aria-label': 'Изпрати имейл до ' + e }) : '—';
function filtered() {
  const t = AstexData.norm(F.q).replace(/\s/g, '');
  return AstexData.requests().filter(r => (!F.kind || r.kind === F.kind) && (!F.status || r.status === F.status) && CMS.inDateRange(r.createdAt, F.from, F.to) &&
    (!t || AstexData.norm([r.name, r.company, r.email, r.phone, r.message].join(' ')).replace(/\s/g, '').includes(t))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
function estimate(r) { return r.items.reduce((s, i) => s + (i.price == null ? 0 : Math.round(i.price * CMS.tierFactor(i.qty) * 100) * i.qty), 0); }
function openRequest(id, refresh) {
  const r = AstexData.requests().find(x => x.id === id), opened = r.updatedAt;
  const st = select(Object.entries(CMS.REQUEST_STATUS), r.status), note = textarea({ rows: 3, value: r.adminNote || '', maxLength: 2000 });
  return modal({
    title: CMS.REQUEST_KIND[r.kind] + ' ' + r.id, description: 'Получено на ' + fmt(r.createdAt), wide: true,
    body() {
      const ro = (l, v, full) => el('div', { class: 'admin-field' + (full ? ' full' : '') }, el('span', { class: 'lbl', text: l }), el('div', {}, v));
      const prod = r.productId ? CATALOG.find(p => p.id === r.productId) || AstexData.product(r.productId) : null;
      const archived = prod && AstexData.state().products[r.productId]?.archived;
      return el('div', { class: 'admin-tab-panel' },
        section('Данни от клиента', grid(ro('Име', r.name || '—'), ro('Фирма', r.company || '—'), ro('Телефон', phoneLink(r.phone)), ro('Имейл', mailLink(r.email)), ro('Съобщение', r.message || '—', true))),
        r.kind === 'quote' && r.items.length ? section('Заявени артикули', el('table', { class: 'admin-items-table' }, el('thead', {}, el('tr', {}, ['Продукт', 'Брой', 'Прибл. стойност без ДДС'].map((h, i) => el('th', { class: i ? 'num' : '', text: h })))), el('tbody', {}, r.items.map(i => el('tr', {}, el('td', { text: i.name + (i.config ? ' (' + i.config + ')' : '') }), el('td', { class: 'num', text: i.qty + ' бр.' }), el('td', { class: 'num', text: i.price == null ? 'по оферта' : eur(Math.round(i.price * CMS.tierFactor(i.qty) * 100) * i.qty) })))), ), el('p', { class: 'admin-hint', text: 'Ориентировъчна стойност без ДДС (с отстъпките за количество): ' + eur(estimate(r)) })) : null,
        r.kind === 'question' && r.productId ? section('Продукт', el('a', { href: '../product.html?id=' + encodeURIComponent(r.productId), target: '_blank', rel: 'noopener', text: (prod ? prod.name + ' · ' : '') + r.productId }), archived ? el('p', { class: 'admin-hint', text: 'Този продукт е архивиран.' }) : null) : null,
        section('Обработка', grid(field('Статус', st)), field('Вътрешна бележка', note, { hint: 'Вижда се само от администратора.' })),
        section('История', el('ul', { class: 'admin-history' }, r.events.slice().reverse().map(ev => el('li', { text: fmt(ev.t) + ' · ' + ev.by + ' · ' + (ev.type === 'status' ? (ev.from ? CMS.REQUEST_STATUS[ev.from] + ' → ' : '') + CMS.REQUEST_STATUS[ev.to] : ev.to) })))));
    },
    async onSave() {
      const rows = AstexData.requests(), cur = rows.find(x => x.id === id);
      if (!cur || cur.updatedAt !== opened) throw AstexData.conflictError();
      const by = CMS.adminUser()?.name || 'Админ', now = new Date().toISOString();
      if (st.value !== cur.status) cur.events.push({ t: now, type: 'status', from: cur.status, to: st.value, by });
      if (note.value !== (cur.adminNote || '')) cur.events.push({ t: now, type: 'note', from: '', to: 'Бележката е променена', by });
      Object.assign(cur, { status: st.value, adminNote: note.value, updatedAt: now }); save(rows);
      CMS.audit({ action: 'request', entity: 'request', entityId: id, summary: 'Запитване ' + id + ': ' + CMS.REQUEST_STATUS[r.status] + ' → ' + CMS.REQUEST_STATUS[st.value] });
      notice('Запитването е обновено.'); refresh(); return true;
    }
  });
}
function render(root_) {
  const q = input({ type: 'search', value: F.q, placeholder: 'Име, фирма, имейл, телефон, съобщение…' }), kind = select([['', 'Всички'], ['quote', 'Оферти'], ['website', 'Сайтове'], ['question', 'Въпроси']], F.kind);
  const st = select([['new', 'Нови'], ['processing', 'В обработка'], ['answered', 'Отговорени'], ['closed', 'Затворени'], ['', 'Всички']], F.status), from = input({ type: 'date', value: F.from }), to = input({ type: 'date', value: F.to });
  const count = el('span', { class: 'cms-count', 'aria-live': 'polite' }), body = el('div');
  root_.append(el('section', { class: 'cms-panel' }, el('div', { class: 'cms-panel-head' }, el('h2', { text: 'Запитвания' }), btn('Обнови', { kind: 'secondary', icon: 'refresh', onClick: () => draw() })),
    el('div', { class: 'cms-filters' }, field('Търсене', q), field('Вид', kind), field('Статус', st), field('От дата', from), field('До дата', to), btn('Изчисти', { kind: 'secondary', onClick: () => { Object.assign(F, { q: '', kind: '', status: '', from: '', to: '', page: 1 }); q.value = from.value = to.value = ''; kind.value = st.value = ''; draw(); } }), count), body));
  function draw() {
    Object.assign(F, { q: q.value, kind: kind.value, status: st.value, from: from.value, to: to.value });
    const rows = filtered(), pages = Math.max(1, Math.ceil(rows.length / PAGE)); F.page = Math.min(F.page, pages);
    count.textContent = rows.length + (rows.length === 1 ? ' запитване' : ' запитвания'); body.textContent = '';
    if (!rows.length) { body.append(el('div', { class: 'cms-orders-empty' }, el('strong', { text: 'Няма запитвания по избраните филтри.' }), el('p', { text: 'Променете филтрите или обновете списъка.' }))); return; }
    const td = (l, ...k) => el('td', { 'data-label': l }, k);
    body.append(el('table', { class: 'cms-orders-table' }, el('thead', {}, el('tr', {}, ['Номер', 'Дата', 'Вид', 'Клиент', 'Съобщение', 'Статус', 'Действие'].map(h => el('th', { scope: 'col', text: h })))),
      el('tbody', {}, rows.slice((F.page - 1) * PAGE, F.page * PAGE).map(r => el('tr', {}, td('Номер', el('strong', { text: r.id })), td('Дата', fmt(r.createdAt)), td('Вид', chip(CMS.REQUEST_KIND[r.kind], KIND_CLASS[r.kind])), td('Клиент', el('span', {}, r.name || '—', el('small', { text: [r.company, r.email].filter(Boolean).join(' · ') }))), td('Съобщение', (r.message || (r.items.length ? r.items.length + ' артикула' : '—')).slice(0, 80)), td('Статус', chip(CMS.REQUEST_STATUS[r.status], ST_CLASS[r.status])), td('Действие', btn('Отвори', { kind: 'secondary', icon: 'pencil', onClick: () => openRequest(r.id, draw) })))))));
    if (pages > 1) body.append(el('div', { class: 'cms-orders-pagination' }, btn('Предишна', { kind: 'secondary', disabled: F.page <= 1, onClick: () => { F.page--; draw(); } }), el('span', { text: F.page + ' / ' + pages }), btn('Следваща', { kind: 'secondary', disabled: F.page >= pages, onClick: () => { F.page++; draw(); } })));
  }
  const dd = AstexData.debounce(() => { F.page = 1; draw(); }); q.addEventListener('input', dd); [kind, st, from, to].forEach(x => x.addEventListener('change', () => { F.page = 1; draw(); })); draw();
}
AstexTabs.requests = { title: 'Запитвания', render, badge: () => AstexData.requests().filter(r => r.status === 'new').length };
})(window);
