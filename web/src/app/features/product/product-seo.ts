import { SCHEMA, absoluteUrl, breadcrumbLd } from '../../core/seo/json-ld';
import { ProductDetail } from './product.model';

const DESCRIPTION_LENGTH = 155;

/** Page title: the admin-set meta title, otherwise the name ("Astex – " is added by the title strategy). */
export function productPageTitle(p: Pick<ProductDetail, 'name' | 'meta_title'>): string {
  return p.meta_title?.trim() || p.name;
}

/** Meta description: `meta_description`, else the start of the description, else "{brand} {name} – {specs}". */
export function productMetaDescription(
  p: Pick<ProductDetail, 'name' | 'brand' | 'description' | 'spec_lines' | 'meta_description'>,
): string {
  const meta = p.meta_description?.trim();
  if (meta) {
    return meta;
  }
  const text = (p.description ?? '').replace(/\s+/g, ' ').trim();
  if (text) {
    return text.length > DESCRIPTION_LENGTH ? text.slice(0, DESCRIPTION_LENGTH).trimEnd() : text;
  }
  const head = [p.brand?.name, p.name].filter(Boolean).join(' ');
  return `${head} – ${p.spec_lines.join(' · ')}`;
}

export { absoluteUrl };

/**
 * `Product` and `BreadcrumbList` JSON-LD (segment 10 rule 20, segment 16 rule 5). The price is the selling price
 * **with** VAT as a decimal string; on-request products are `BackOrder`. `seller` is the company name from the
 * content store.
 */
export function buildProductJsonLd(
  p: ProductDetail,
  origin: string,
  seller?: string,
): [Record<string, unknown>, Record<string, unknown>] {
  const url = absoluteUrl(origin, `/produkt/${p.slug}`);
  const price = (p.price.selling.inc_vat / 100).toFixed(2);
  const images = p.images.map((i) => absoluteUrl(origin, i.full));
  const properties = p.spec_table
    .flatMap((g) => g.rows)
    .filter((r): r is { label: string; value: string } => !!r.label && !!r.value)
    .map((r) => ({ '@type': 'PropertyValue', name: r.label, value: r.value }));

  const product: Record<string, unknown> = {
    '@context': SCHEMA,
    '@type': 'Product',
    name: p.name,
    sku: p.sku,
    ...(p.brand ? { brand: { '@type': 'Brand', name: p.brand.name } } : {}),
    ...(images.length ? { image: images } : {}),
    description: productMetaDescription(p),
    category: p.category.name,
    ...(properties.length ? { additionalProperty: properties } : {}),
    url,
    offers: {
      '@type': 'Offer',
      price,
      priceCurrency: 'EUR',
      availability: p.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/BackOrder',
      itemCondition: 'https://schema.org/NewCondition',
      url,
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        price,
        priceCurrency: 'EUR',
        valueAddedTaxIncluded: true,
      },
      ...(p.promo_ends_on ? { priceValidUntil: p.promo_ends_on } : {}),
      ...(seller ? { seller: { '@type': 'Organization', name: seller } } : {}),
    },
  };

  return [
    product,
    breadcrumbLd(
      origin,
      [{ name: p.category.name, path: `/katalog/${p.category.slug}` }, { name: p.name }],
      `/produkt/${p.slug}`,
    ),
  ];
}
