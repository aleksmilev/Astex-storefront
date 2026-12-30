/** The pages a signed-in or just-signed-in customer must not be sent back to. */
const AUTH_PATHS = ['/vhod', '/registratsia', '/zabravena-parola', '/nova-parola'];

const DEFAULT_TARGET = '/profil';
const MAX_LENGTH = 300;

/**
 * Turns the `next` query parameter into a safe in-app path (path + query + fragment), or `/profil`.
 * Accepts only a single leading `/`: no `//`, no backslash, no scheme, no `..`, no control characters,
 * at most 300 characters, and not an auth page itself.
 */
export function safeNext(raw: string | null | undefined): string {
  if (typeof raw !== 'string' || raw === '' || raw.length > MAX_LENGTH) {
    return DEFAULT_TARGET;
  }
  if (!raw.startsWith('/') || raw.startsWith('//')) {
    return DEFAULT_TARGET;
  }
  // eslint-disable-next-line no-control-regex
  if (raw.includes('\\') || /[\u0000-\u001f\u007f\s]/.test(raw)) {
    return DEFAULT_TARGET;
  }
  const path = raw.split(/[?#]/)[0];
  if (path.split('/').some((segment) => segment === '..' || segment === '.')) {
    return DEFAULT_TARGET;
  }
  // `/%2e%2e/` style traversal and encoded slashes/backslashes in the path.
  if (/%2e|%2f|%5c/i.test(path)) {
    return DEFAULT_TARGET;
  }
  if (AUTH_PATHS.includes(path.replace(/\/+$/, ''))) {
    return DEFAULT_TARGET;
  }
  return raw;
}
