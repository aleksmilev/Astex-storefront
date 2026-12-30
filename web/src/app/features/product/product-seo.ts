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

export const absoluteUrl = (origin: string, path: string): string => new URL(path, origin).href;

/**
 * `Product` and `BreadcrumbList` JSON-LD (segment 10 rule 20). The price is the selling price **with** VAT as a
 * decimal string; on-request products are `BackOrder`.
 */
export function buildProductJsonLd(p: ProductDetail, origin: string): object[] {
  const url = absoluteUrl(origin, `/produkt/${p.slug}`);
  const price = (p.price.selling.inc_vat / 100).toFixed(2);
  const images = p.images.map((i) => absoluteUrl(origin, i.full));

  const product: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    sku: p.sku,
    ...(p.brand ? { brand: { '@type': 'Brand', name: p.brand.name } } : {}),
    ...(images.length ? { image: images } : {}),
    description: productMetaDescription(p),
    url,
    offers: {
      '@type': 'Offer',
      price,
      priceCurrency: 'EUR',
      availability: p.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/BackOrder',
      url,
      priceSpecification: {
        '@type': 'PriceSpecification',
        price,
        priceCurrency: 'EUR',
        valueAddedTaxIncluded: true,
      },
    },
  };

  const breadcrumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { name: 'Начало', item: absoluteUrl(origin, '/') },
      { name: p.category.name, item: absoluteUrl(origin, `/katalog/${p.category.slug}`) },
      { name: p.name, item: url },
    ].map((entry, i) => ({ '@type': 'ListItem', position: i + 1, ...entry })),
  };

  return [product, breadcrumbs];
}
