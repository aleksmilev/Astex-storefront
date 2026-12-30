import { safeNext } from './safe-next';

describe('safeNext', () => {
  it.each([
    ['/profil', '/profil'],
    ['/kolichka', '/kolichka'],
    ['/katalog/laptopi?marka=dell&sort=tsena-nizh', '/katalog/laptopi?marka=dell&sort=tsena-nizh'],
    ['/profil/porachki/AX-1234567', '/profil/porachki/AX-1234567'],
    ['/produkt/x#spec', '/produkt/x#spec'],
  ])('keeps the internal path %s', (raw, expected) => {
    expect(safeNext(raw)).toBe(expected);
  });

  it.each([
    ['//evil.com'],
    ['///evil.com'],
    ['https://evil.com/x'],
    ['http://evil.com'],
    ['javascript:alert(1)'],
    ['evil.com'],
    ['profil'],
    ['/\\evil.com'],
    ['/a\\b'],
    ['/../'],
    ['/a/../b'],
    ['/./a'],
    ['/%2e%2e/x'],
    ['/%2F%2Fevil.com'],
    ['/a b'],
    ['/a\nb'],
    ['/a\tb'],
    ['/' + 'a'.repeat(300)],
    [''],
    [null],
    [undefined],
  ])('falls back to /profil for %j', (raw) => {
    expect(safeNext(raw as string | null | undefined)).toBe('/profil');
  });

  it('accepts exactly 300 characters', () => {
    const path = '/' + 'a'.repeat(299);
    expect(safeNext(path)).toBe(path);
  });

  it.each([
    '/vhod',
    '/vhod?next=/vhod',
    '/registratsia',
    '/zabravena-parola',
    '/nova-parola?token=x',
    '/vhod/',
  ])('never sends the customer back to the auth page %s', (raw) => {
    expect(safeNext(raw)).toBe('/profil');
  });
});
