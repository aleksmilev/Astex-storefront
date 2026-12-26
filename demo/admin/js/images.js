/* Image pipeline + picker. Images become small WebP data URLs because they live in localStorage (~5 MB). */
(function (root) {
'use strict';
const { el, btn } = AstexUI;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'], MAX_BYTES = 15 * 1048576, MAX_SIDE = 1000, TARGET = 150 * 1024, MIN_WIDTH = 360;
const toDataUrl = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
const toBlob = (canvas, q) => new Promise(res => canvas.toBlob(res, 'image/webp', q));
async function process(file) {
  if (!TYPES.includes(file.type)) throw new Error('Позволени са JPG, PNG, WebP и AVIF.');
  if (file.size > MAX_BYTES) throw new Error('Файлът е по-голям от 15 MB.');
  let bmp;
  try { bmp = await createImageBitmap(file); } catch (e) { throw new Error('Изображението не може да бъде прочетено.'); }
  let w = bmp.width, h = bmp.height; const k = Math.min(1, MAX_SIDE / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
  let q = .8, blob;
  for (let i = 0; i < 12; i++) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(bmp, 0, 0, w, h);
    blob = await toBlob(c, q);
    if (blob.size <= TARGET || w <= MIN_WIDTH) break;
    w = Math.round(w * .8); h = Math.round(h * .8); q = .75;
  }
  return toDataUrl(blob);
}
/* imagePicker({value:{src,alt,plain}, label, allowPlain, lock(bool), onChange}) -> {el, get()} */
function imagePicker(o) {
  const st = Object.assign({ src: '', alt: '', plain: false }, o.value || {});
  const preview = el('div', { class: 'admin-image-preview' }), msg = el('p', { class: 'admin-error', role: 'alert' });
  const file = el('input', { type: 'file', accept: TYPES.join(','), hidden: true, tabindex: -1 });
  const alt = el('input', { type: 'text', value: st.alt, maxLength: 250, autocomplete: 'off', 'aria-describedby': 'alt-hint-' + AstexUI.nextId('a'), oninput: () => { st.alt = alt.value; } });
  const drawPreview = () => { preview.textContent = ''; preview.append(st.src ? el('img', { src: AstexUI.imgSrc(st.src), alt: st.alt || 'Преглед' }) : el('span', { class: 'admin-hint', text: 'Няма изображение' })); };
  async function handle(f) {
    if (!f) return; msg.textContent = ''; o.lock && o.lock(true); zone.classList.add('busy');
    try { st.src = await process(f); if (!st.alt) { st.alt = alt.value = ''; } drawPreview(); o.onChange && o.onChange(); }
    catch (e) { msg.textContent = e.message; } finally { o.lock && o.lock(false); zone.classList.remove('busy'); file.value = ''; }
  }
  const pick = btn('Избери файл', { kind: 'secondary', icon: 'upload', onClick: () => file.click() });
  const zone = el('div', { class: 'admin-upload', tabindex: 0, role: 'button', 'aria-label': 'Изберете или плъзнете изображение', onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } } },
    el('strong', { text: 'Изберете или плъзнете изображение' }), pick, el('small', { class: 'admin-hint', text: 'JPG, PNG, WebP, AVIF · до 15 MB' }));
  zone.addEventListener('click', e => { if (e.target === zone) file.click(); });
  ['dragenter', 'dragover'].forEach(t => zone.addEventListener(t, e => { e.preventDefault(); zone.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => zone.addEventListener(t, e => { e.preventDefault(); zone.classList.remove('over'); }));
  zone.addEventListener('drop', e => handle(e.dataTransfer.files[0]));
  file.addEventListener('change', () => handle(file.files[0]));
  const plain = o.allowPlain ? AstexUI.check('Снимка на бял фон (без рамка)', st.plain, { onchange: ev => { st.plain = ev.target.checked; } }) : null;
  drawPreview();
  const root_ = el('div', { class: 'admin-image-picker' }, o.label ? el('h4', { text: o.label }) : null, el('div', { class: 'admin-image-row' }, preview,
    el('div', { class: 'admin-image-side' }, zone, file, el('div', { class: 'admin-field' }, el('label', { text: 'Алтернативен текст' }), alt, el('small', { class: 'admin-hint', text: 'Кратко описание за потребители на екранен четец.' })), plain ? plain.el : null, msg)));
  return { el: root_, get: () => Object.assign({}, st), original: o.value?.src || '' };
}
root.AstexImages = { process, imagePicker };
})(window);
