import { isPersonal } from './personal';

describe('isPersonal', () => {
  it('matches personal endpoints', () => {
    for (const u of [
      '/api/baskets',
      '/api/cart/items/3',
      '/api/me',
      '/api/me/orders?x=1',
      '/api/auth/login',
      '/api/editor/session',
      'http://api:8000/api/favorites/4',
    ]) {
      expect(isPersonal(u)).toBe(true);
    }
  });
  it('does not match public endpoints', () => {
    for (const u of [
      '/api/products',
      '/api/shop-config',
      '/api/menu',
      '/api/content?groups=home',
      '/api/meta',
    ]) {
      expect(isPersonal(u)).toBe(false);
    }
  });
});
