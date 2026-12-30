/**
 * Endpoints that return or change a visitor's own data. They must never run during SSR and
 * are excluded from the HTTP transfer cache.
 */
const PERSONAL_PREFIXES = [
  '/api/baskets',
  '/api/cart',
  '/api/quote',
  '/api/favorites',
  '/api/me',
  '/api/auth',
  '/api/checkout',
  '/api/orders',
  '/api/editor',
];

export function isPersonal(url: string): boolean {
  const path = url.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
  return PERSONAL_PREFIXES.some((p) => path === p || path.startsWith(p + '/'));
}
