import { breadcrumbLd, itemListLd, organizationLd } from './json-ld';

const ORIGIN = 'https://astex.example';
const org = {
  company: 'Астекс Технолоджис ЕООД',
  phone: '+359 2 000 00 00',
  email: 'office@astex.example',
  address: 'София, Бизнес парк, сграда 7',
  eik: '000000000',
};

describe('organizationLd', () => {
  it('builds name, url, logo, contacts and a Bulgarian PostalAddress', () => {
    const ld = organizationLd(org, ORIGIN);
    expect(ld).toMatchObject({
      '@type': 'Organization',
      name: 'Астекс Технолоджис ЕООД',
      url: 'https://astex.example/',
      logo: 'https://astex.example/logo.svg',
      telephone: '+359 2 000 00 00',
      email: 'office@astex.example',
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'София',
        streetAddress: 'Бизнес парк, сграда 7',
        addressCountry: 'BG',
      },
    });
  });

  it('leaves out the placeholder ЕИК and uses a real one as taxID', () => {
    expect('taxID' in organizationLd(org, ORIGIN)).toBe(false);
    expect(organizationLd({ ...org, eik: '123456789' }, ORIGIN)['taxID']).toBe('123456789');
  });

  it('keeps a single-part address as the street', () => {
    const ld = organizationLd({ ...org, address: 'ул. Тест 1' }, ORIGIN) as any;
    expect(ld.address.streetAddress).toBe('ул. Тест 1');
    expect('addressLocality' in ld.address).toBe(false);
  });
});

describe('breadcrumbLd and itemListLd', () => {
  it('starts with Начало and gives the last crumb the current path', () => {
    const ld = breadcrumbLd(
      ORIGIN,
      [{ name: 'Каталог', path: '/katalog' }, { name: 'Лаптопи' }],
      '/katalog/laptopi',
    ) as any;
    expect(ld.itemListElement.map((i: any) => i.item)).toEqual([
      'https://astex.example/',
      'https://astex.example/katalog',
      'https://astex.example/katalog/laptopi',
    ]);
  });

  it('lists cards with positions and product URLs', () => {
    const ld = itemListLd(ORIGIN, [
      { slug: 'a-1', name: 'A' },
      { slug: 'b-2', name: 'B' },
    ]) as any;
    expect(ld.itemListElement[1]).toEqual({
      '@type': 'ListItem',
      position: 2,
      url: 'https://astex.example/produkt/b-2',
      name: 'B',
    });
  });
});
