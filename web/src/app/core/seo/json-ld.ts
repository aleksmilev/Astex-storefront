/** Pure builders for the site's schema.org JSON-LD (segment 16 rule 5). `SeoService.setJsonLd` renders them. */

export const SCHEMA = 'https://schema.org';

export const absoluteUrl = (origin: string, path: string): string => new URL(path, origin).href;

export interface OrganizationInput {
  company: string;
  phone: string;
  email: string;
  address: string;
  /** The ЕИК as stored (digits only); the placeholder `000000000` and blanks are ignored. */
  eik: string;
}

/** "София, Бизнес парк, сграда 7" → locality "София", street "Бизнес парк, сграда 7". */
function postalAddress(address: string): Record<string, string> {
  const [locality, ...rest] = address.split(',').map((part) => part.trim());
  const street = rest.join(', ');
  return {
    '@type': 'PostalAddress',
    ...(street
      ? { addressLocality: locality, streetAddress: street }
      : { streetAddress: locality }),
    addressCountry: 'BG',
  };
}

const isRealEik = (eik: string): boolean => /^\d{9,13}$/.test(eik) && !/^0+$/.test(eik);

export function organizationLd(input: OrganizationInput, origin: string): Record<string, unknown> {
  const eik = input.eik.trim();
  return {
    '@context': SCHEMA,
    '@type': 'Organization',
    name: input.company,
    url: absoluteUrl(origin, '/'),
    logo: absoluteUrl(origin, '/logo.svg'),
    ...(input.phone ? { telephone: input.phone } : {}),
    ...(input.email ? { email: input.email } : {}),
    ...(input.address ? { address: postalAddress(input.address) } : {}),
    ...(isRealEik(eik) ? { taxID: eik } : {}),
  };
}

export interface Crumb {
  name: string;
  /** Site-relative path; the current page has none and uses `currentPath`. */
  path?: string;
}

/** `BreadcrumbList` mirroring the visible crumbs; "Начало" is always first. */
export function breadcrumbLd(
  origin: string,
  crumbs: Crumb[],
  currentPath: string,
): Record<string, unknown> {
  const all: Crumb[] = [{ name: 'Начало', path: '/' }, ...crumbs];
  return {
    '@context': SCHEMA,
    '@type': 'BreadcrumbList',
    itemListElement: all.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: absoluteUrl(origin, c.path ?? currentPath),
    })),
  };
}

/** `ItemList` of a listing's first page. */
export function itemListLd(
  origin: string,
  cards: readonly { slug: string; name: string }[],
): Record<string, unknown> {
  return {
    '@context': SCHEMA,
    '@type': 'ItemList',
    itemListElement: cards.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: absoluteUrl(origin, `/produkt/${c.slug}`),
      name: c.name,
    })),
  };
}
