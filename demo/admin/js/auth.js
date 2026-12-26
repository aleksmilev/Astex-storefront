/* Cosmetic admin authentication. There is no server: the password hash lives in localStorage next to
   the data it "protects", so this is NOT security, only a realistic flow for the demo. */
(function (root) {
'use strict';
const { rd, wr } = CMS;
const THROTTLE_MAX = 5, THROTTLE_MS = 15 * 60e3;
const MSG = { bad: 'Невалиден имейл или парола.', empty: 'Попълнете имейл и парола.', throttle: 'Твърде много неуспешни опити. Опитайте отново след 15 минути.' };
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
async function hash(salt, pw) {
  const text = salt + pw;
  if (root.crypto && crypto.subtle) return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  let h = 5381; for (const c of text) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return 'weak-' + h.toString(16); // fallback when SubtleCrypto is unavailable
}
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; };
const salt = () => hex(crypto.getRandomValues(new Uint8Array(8)));
async function ensureSeed() {
  if (rd('admin-users', []).length) return;
  const s = salt();
  wr('admin-users', [{ id: 'u1', email: 'admin@test.com', name: 'Test Admin', salt: s, hash: await hash(s, '123456'), active: true, pwdChangedAt: 0, lastLoginAt: null }]);
}
const failures = email => rd('admin-throttle', []).filter(a => !a.ok && a.email === email && Date.now() - a.t < THROTTLE_MS).length;
function safeNext(next) { return typeof next === 'string' && /^[A-Za-z0-9_\-./]+\.html(\?[A-Za-z0-9_\-=&%.]*)?$/.test(next) && !next.includes('//') && !next.startsWith('/') && !next.includes('..') || next === '../index.html' ? next : ''; }
async function login(email, pw) {
  email = String(email || '').trim().toLowerCase();
  if (!email || !pw) throw new Error(MSG.empty);
  await ensureSeed();
  if (failures(email) >= THROTTLE_MAX) throw new Error(MSG.throttle);
  const users = rd('admin-users', []), u = users.find(x => x.email === email && x.active !== false);
  const ok = u ? same(await hash(u.salt, pw), u.hash) : (await hash('x', pw), false);
  const log = rd('admin-throttle', []); log.push({ email, t: Date.now(), ok }); wr('admin-throttle', log.slice(-50));
  if (!ok) throw new Error(failures(email) >= THROTTLE_MAX ? MSG.throttle : MSG.bad);
  u.lastLoginAt = Date.now(); wr('admin-users', users);
  wr('admin-session', { uid: u.id, loginAt: Date.now(), lastSeen: Date.now(), pwdAt: u.pwdChangedAt || 0 });
  CMS.audit({ action: 'login', entity: 'admin', summary: 'Вход' });
  return u;
}
function require_() {
  if (CMS.adminActive()) { const s = rd('admin-session', null); s.lastSeen = Date.now(); wr('admin-session', s); return true; }
  const here = location.pathname.split('/').pop() + location.search;
  location.replace('portal.html?next=' + encodeURIComponent(here)); return false;
}
async function changePassword(cur, next, repeat) {
  const users = rd('admin-users', []), u = CMS.adminUser();
  if (!u) throw new Error('Нямате достъп. Влезте отново.');
  const me = users.find(x => x.id === u.id);
  if (!same(await hash(me.salt, cur), me.hash)) throw new Error('Текущата парола е грешна.');
  if (next !== repeat) throw new Error('Паролите не съвпадат.');
  // the real Domora app demands 12-200 characters; the demo account's 123456 is shorter, so the demo rule is 8+
  if (next.length < 8) throw new Error('Паролата трябва да е поне 8 знака.');
  if (next.toLowerCase() === me.email) throw new Error('Паролата не може да съвпада с имейла.');
  me.salt = salt(); me.hash = await hash(me.salt, next); me.pwdChangedAt = Date.now(); wr('admin-users', users);
  const s = rd('admin-session', {}); s.pwdAt = me.pwdChangedAt; wr('admin-session', s);
  CMS.audit({ action: 'password', entity: 'admin', summary: 'Сменена парола' });
}
root.AstexAuth = { ensureSeed, login, require: require_, changePassword, safeNext, MSG, user: CMS.adminUser, active: () => CMS.adminActive() };
})(window);
