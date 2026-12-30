import { buildProductJsonLd, productMetaDescription, productPageTitle } from './product-seo';
import { ProductDetail } from './product.model';

const ORIGIN = 'https://astex.example';

const product = (over: Partial<ProductDetail> = {}): ProductDetail =>
  ({
    id: 1,
    sku: 'AX-1009',
    slug: 'dell-wd19s-ax-1009',
    name: 'Dell WD19S USB-C Dock',
    brand: { name: 'Dell', slug: 'dell' },
    category: { name: 'Периферия и аксесоари', slug: 'periferiya-i-aksesoari' },
    in_stock: true,
    description: 'Докинг станция за офис.',
    spec_lines: ['USB-C', '130 W'],
    spec_table: [],
    images: [
      {
        alt: 'a',
        thumb: '/s/t1.webp',
        card: '/s/c1.webp',
        full: '/storage/p/1-full.webp',
        width: 1,
        height: 1,
      },
      {
        alt: 'b',
        thumb: '/s/t2.webp',
        card: '/s/c2.webp',
        full: '/storage/p/2-full.webp',
        width: 1,
        height: 1,
      },
    ],
    // a promotion: the selling price (118,15 ex, 141,78 inc) is what Google must see
    price: {
      selling: { ex_vat: 11815, inc_vat: 14178 },
      regular: { ex_vat: 13900, inc_vat: 16680 },
      promo: true,
      badge: '−15%',
    },
    ...over,
  }) as unknown as ProductDetail;

describe('buildProductJsonLd', () => {
  it('describes an in-stock promo product with the selling price including VAT', () => {
    const [ld] = buildProductJsonLd(product(), ORIGIN) as any[];
    expect(ld['@type']).toBe('Product');
    expect(ld.name).toBe('Dell WD19S USB-C Dock');
    expect(ld.sku).toBe('AX-1009');
    expect(ld.brand).toEqual({ '@type': 'Brand', name: 'Dell' });
    expect(ld.url).toBe('https://astex.example/produkt/dell-wd19s-ax-1009');
    expect(ld.offers.price).toBe('141.78');
    expect(ld.offers.priceCurrency).toBe('EUR');
    expect(ld.offers.availability).toBe('https://schema.org/InStock');
    expect(ld.offers.priceSpecification.valueAddedTaxIncluded).toBe(true);
    expect(ld.offers.url).toBe(ld.url);
  });

  it('uses BackOrder for an on-request product', () => {
    const [ld] = buildProductJsonLd(product({ in_stock: false }), ORIGIN) as any[];
    expect(ld.offers.availability).toBe('https://schema.org/BackOrder');
  });

  it('lists absolute image URLs of the full variants', () => {
    const [ld] = buildProductJsonLd(product(), ORIGIN) as any[];
    expect(ld.image).toEqual([
      'https://astex.example/storage/p/1-full.webp',
      'https://astex.example/storage/p/2-full.webp',
    ]);
  });

  it('omits image and brand when the product has none', () => {
    const [ld] = buildProductJsonLd(product({ images: [], brand: null }), ORIGIN) as Record<
      string,
      any
    >[];
    expect('image' in ld).toBe(false);
    expect('brand' in ld).toBe(false);
  });

  it('builds the breadcrumb Начало → category → product in order', () => {
    const [, crumbs] = buildProductJsonLd(product(), ORIGIN) as any[];
    expect(crumbs['@type']).toBe('BreadcrumbList');
    expect(crumbs.itemListElement.map((e: any) => [e.position, e.name, e.item])).toEqual([
      [1, 'Начало', 'https://astex.example/'],
      [2, 'Периферия и аксесоари', 'https://astex.example/katalog/periferiya-i-aksesoari'],
      [3, 'Dell WD19S USB-C Dock', 'https://astex.example/produkt/dell-wd19s-ax-1009'],
    ]);
  });
});

describe('productMetaDescription', () => {
  it('prefers the meta description', () => {
    expect(productMetaDescription(product({ meta_description: ' Мета ' }))).toBe('Мета');
  });

  it('cuts the description at 155 characters', () => {
    const long = 'дума '.repeat(60);
    const text = productMetaDescription(product({ description: long }));
    expect(text.length).toBeLessThanOrEqual(155);
    expect(long.startsWith(text)).toBe(true);
  });

  it('falls back to brand, name and spec lines', () => {
    expect(productMetaDescription(product({ description: '' }))).toBe(
      'Dell Dell WD19S USB-C Dock – USB-C · 130 W',
    );
  });
});

describe('productPageTitle', () => {
  it('uses the meta title when set, otherwise the name', () => {
    expect(productPageTitle(product({ meta_title: 'Докинг станция Dell' }))).toBe(
      'Докинг станция Dell',
    );
    expect(productPageTitle(product())).toBe('Dell WD19S USB-C Dock');
  });
});

describe('buildProductJsonLd details', () => {
  const full = (over: Partial<ProductDetail> = {}) =>
    product({
      spec_table: [
        {
          group: null,
          rows: [
            { label: 'Марка', value: 'Dell' },
            { label: null, value: 'USB-C' },
          ],
        },
        { group: 'Основни', rows: [{ label: 'Мощност', value: '130 W' }] },
      ],
      ...over,
    });

  it('adds category, additionalProperty (labelled rows only), condition and seller', () => {
    const [ld] = buildProductJsonLd(full(), ORIGIN, 'Астекс ЕООД') as any[];
    expect(ld.category).toBe('Периферия и аксесоари');
    expect(ld.additionalProperty).toEqual([
      { '@type': 'PropertyValue', name: 'Марка', value: 'Dell' },
      { '@type': 'PropertyValue', name: 'Мощност', value: '130 W' },
    ]);
    expect(ld.offers.itemCondition).toBe('https://schema.org/NewCondition');
    expect(ld.offers.seller).toEqual({ '@type': 'Organization', name: 'Астекс ЕООД' });
    expect(ld.offers.priceSpecification['@type']).toBe('UnitPriceSpecification');
  });

  it('has priceValidUntil only for an active promotion with an end date', () => {
    const [promo] = buildProductJsonLd(full({ promo_ends_on: '2027-01-31' }), ORIGIN) as any[];
    expect(promo.offers.priceValidUntil).toBe('2027-01-31');
    const [none] = buildProductJsonLd(full(), ORIGIN) as any[];
    expect('priceValidUntil' in none.offers).toBe(false);
  });

  it('puts the breadcrumb in the visible order with absolute URLs', () => {
    const [, bc] = buildProductJsonLd(full(), ORIGIN) as any[];
    expect(bc.itemListElement.map((i: any) => [i.position, i.name, i.item])).toEqual([
      [1, 'Начало', 'https://astex.example/'],
      [2, 'Периферия и аксесоари', 'https://astex.example/katalog/periferiya-i-aksesoari'],
      [3, 'Dell WD19S USB-C Dock', 'https://astex.example/produkt/dell-wd19s-ax-1009'],
    ]);
  });

  it('turns an on-request product into BackOrder', () => {
    const [ld] = buildProductJsonLd(full({ in_stock: false }), ORIGIN) as any[];
    expect(ld.offers.availability).toBe('https://schema.org/BackOrder');
  });
});
