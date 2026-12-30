import { Params } from '@angular/router';
import { QueryParams } from '../../core/api/api.service';
import { Availability, FacetKey, ListingState, Pool, PriceBand, SortKey } from './catalog.model';

/**
 * Maps the readable Bulgarian listing URL to the state and to the API parameters and back (general plan §8,
 * segment 09 rules 8, 13, 16, 17). The URL is the single source of truth; unknown params and values are dropped.
 *
 *   ?marka=dell,hp&nalichnost=v-nalichnost&tsena=100-499&ram_gb=16,32&sort=tsena-vazh&stranitsa=2
 */

export const PER_PAGE = 24;

const MAX_PAGE = 100_000;

const AVAILABILITY_TO_URL: Record<Availability, string> = {
  in_stock: 'v-nalichnost',
  on_request: 'po-zayavka',
};
const PRICE_TO_URL: Record<PriceBand, string> = {
  lt100: 'do-100',
  '100-499': '100-499',
  '500-999': '500-999',
  gte1000: 'ot-1000',
};
const SORT_TO_URL: Record<SortKey, string | null> = {
  rec: null,
  price_asc: 'tsena-vazh',
  price_desc: 'tsena-nizh',
};

/** Facet value order inside one URL param (the order of the facets in the API). */
const AVAILABILITY_ORDER: Availability[] = ['in_stock', 'on_request'];
const PRICE_ORDER: PriceBand[] = ['lt100', '100-499', '500-999', 'gte1000'];

const invert = <K extends string>(map: Record<K, string | null>): Map<string, K> =>
  new Map((Object.entries(map) as [K, string | null][]).flatMap(([k, v]) => (v ? [[v, k]] : [])));

const URL_TO_AVAILABILITY = invert(AVAILABILITY_TO_URL);
const URL_TO_PRICE = invert(PRICE_TO_URL);
const URL_TO_SORT = invert(SORT_TO_URL);

const BRAND_TOKEN = /^[a-z0-9][a-z0-9-]*$/;

/** The URL params the listing owns besides attribute keys. */
const FIXED_PARAMS = ['q', 'marka', 'nalichnost', 'tsena', 'sort', 'stranitsa'];

export const emptyListingState = (): ListingState => ({
  availability: [],
  price: [],
  brand: [],
  attr: {},
  sort: 'rec',
  page: 1,
});

// --- value escaping: attribute values may contain commas (`15,6"`), the URL joins values with commas ---

const escapeToken = (value: string): string => value.replaceAll('%', '%25').replaceAll(',', '%2C');
const unescapeToken = (token: string): string =>
  token.replaceAll('%2C', ',').replaceAll('%25', '%');

const first = (raw: unknown): string => {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
};

/** Splits one URL param into its non-empty tokens, without duplicates. */
const tokens = (raw: unknown): string[] => {
  const parts = (Array.isArray(raw) ? raw.join(',') : typeof raw === 'string' ? raw : '').split(
    ',',
  );
  return [...new Set(parts.map((p) => p.trim()).filter(Boolean))];
};

const inOrder = <T extends string>(selected: T[], order: readonly T[]): T[] =>
  order.filter((v) => selected.includes(v));

export function parsePage(raw: unknown): number {
  const text = first(raw).trim();
  if (!/^\d+$/.test(text)) {
    return 1;
  }
  const n = Number(text);
  return n >= 1 ? Math.min(n, MAX_PAGE) : 1;
}

/** `attributeKeys` are the filterable attribute keys of the category, in display order (none for other pools). */
export function parseListingUrl(
  queryParams: Params,
  attributeKeys: readonly string[],
): ListingState {
  const availability = tokens(queryParams['nalichnost']).flatMap((t) => {
    const v = URL_TO_AVAILABILITY.get(t);
    return v ? [v] : [];
  });
  const price = tokens(queryParams['tsena']).flatMap((t) => {
    const v = URL_TO_PRICE.get(t);
    return v ? [v] : [];
  });
  const brand = tokens(queryParams['marka']).filter((t) => BRAND_TOKEN.test(t));

  const attr: Record<string, string[]> = {};
  for (const key of attributeKeys) {
    if (FIXED_PARAMS.includes(key)) {
      continue;
    }
    const values = tokens(queryParams[key]).map(unescapeToken);
    if (values.length) {
      attr[key] = [...new Set(values)];
    }
  }

  return {
    availability: inOrder(availability, AVAILABILITY_ORDER),
    price: inOrder(price, PRICE_ORDER),
    brand,
    attr,
    sort: URL_TO_SORT.get(first(queryParams['sort']).trim()) ?? 'rec',
    page: parsePage(queryParams['stranitsa']),
  };
}

/**
 * The query string for a state: stable order (`q`, `marka`, `nalichnost`, `tsena`, attributes in `attributeOrder`,
 * `sort`, `stranitsa`), comma-joined values, defaults (sort `rec`, page 1) left out.
 */
export function toQueryParams(
  state: ListingState,
  attributeOrder: readonly string[],
  q?: string,
): Params {
  const params: Params = {};
  const search = (q ?? '').trim();
  if (search) {
    params['q'] = search;
  }
  if (state.brand.length) {
    params['marka'] = state.brand.join(',');
  }
  if (state.availability.length) {
    params['nalichnost'] = inOrder(state.availability, AVAILABILITY_ORDER)
      .map((v) => AVAILABILITY_TO_URL[v])
      .join(',');
  }
  if (state.price.length) {
    params['tsena'] = inOrder(state.price, PRICE_ORDER)
      .map((v) => PRICE_TO_URL[v])
      .join(',');
  }
  for (const key of attributeOrder) {
    const values = state.attr[key];
    if (values?.length && !FIXED_PARAMS.includes(key)) {
      params[key] = values.map(escapeToken).join(',');
    }
  }
  const sort = SORT_TO_URL[state.sort];
  if (sort) {
    params['sort'] = sort;
  }
  if (state.page > 1) {
    params['stranitsa'] = String(state.page);
  }
  return params;
}

/** The parameters of `GET /api/products` for a pool and a state. Defaults (sort `rec`, page 1) are omitted. */
export function toApiParams(pool: Pool, state: ListingState): QueryParams {
  const params: Record<string, string | number | string[]> = {};
  switch (pool.kind) {
    case 'category':
      params['category'] = pool.slug;
      break;
    case 'search':
      params['q'] = pool.q.trim();
      break;
    case 'promo':
      params['promo'] = '1';
      break;
    case 'all':
      break;
  }
  if (state.availability.length) {
    params['availability[]'] = state.availability;
  }
  if (state.price.length) {
    params['price[]'] = state.price;
  }
  if (state.brand.length) {
    params['brand[]'] = state.brand;
  }
  if (pool.kind === 'category') {
    for (const [key, values] of Object.entries(state.attr)) {
      if (values.length) {
        params[`attr[${key}][]`] = values;
      }
    }
  }
  if (state.sort !== 'rec') {
    params['sort'] = state.sort;
  }
  if (state.page > 1) {
    params['page'] = state.page;
  }
  params['per_page'] = PER_PAGE;
  return params;
}

// --- state changes (all reset the page to 1; none mutates its input) ---

/** The selected values of one facet group (`availability`, `price`, `brand` or `attr.<key>`). */
export function selectedValues(state: ListingState, group: FacetKey): string[] {
  if (group === 'availability' || group === 'price' || group === 'brand') {
    return state[group];
  }
  return group.startsWith('attr.') ? (state.attr[group.slice(5)] ?? []) : [];
}

function withValues(state: ListingState, group: FacetKey, values: string[]): ListingState {
  const next: ListingState = { ...state, attr: { ...state.attr }, page: 1 };
  if (group === 'availability') {
    next.availability = values as Availability[];
  } else if (group === 'price') {
    next.price = values as PriceBand[];
  } else if (group === 'brand') {
    next.brand = values;
  } else if (group.startsWith('attr.')) {
    const key = group.slice(5);
    if (values.length) {
      next.attr[key] = values;
    } else {
      delete next.attr[key];
    }
  }
  return next;
}

export function withToggled(state: ListingState, group: FacetKey, value: string): ListingState {
  const current = selectedValues(state, group);
  return withValues(
    state,
    group,
    current.includes(value) ? current.filter((v) => v !== value) : [...current, value],
  );
}

export function withoutValue(state: ListingState, group: FacetKey, value: string): ListingState {
  return withValues(
    state,
    group,
    selectedValues(state, group).filter((v) => v !== value),
  );
}

/** No filters, page 1, the sort stays. */
export function cleared(state: ListingState): ListingState {
  return { ...emptyListingState(), sort: state.sort };
}

export function withSort(state: ListingState, sort: SortKey): ListingState {
  return { ...state, sort, page: 1 };
}

export function withPage(state: ListingState, page: number): ListingState {
  return { ...state, page: Math.max(1, Math.floor(page)) };
}

export function hasFilters(state: ListingState): boolean {
  return (
    state.availability.length > 0 ||
    state.price.length > 0 ||
    state.brand.length > 0 ||
    Object.values(state.attr).some((v) => v.length > 0)
  );
}

/** The router path of a pool (`/katalog/laptopi`); the query string comes from `toQueryParams`. */
export function poolPath(pool: Pool): string {
  switch (pool.kind) {
    case 'category':
      return `/katalog/${pool.slug}`;
    case 'promo':
      return '/promotsii';
    case 'search':
      return '/tarsene';
    case 'all':
      return '/katalog';
  }
}

/**
 * The canonical URL (site-relative) of a listing: the pool URL without filters or sort, plus `stranitsa` above
 * page 1. A search has none (it is `noindex`).
 */
export function canonicalFor(pool: Pool, state: ListingState): string | null {
  if (pool.kind === 'search') {
    return null;
  }
  const query = new URLSearchParams();
  if (state.page > 1) {
    query.set('stranitsa', String(state.page));
  }
  const qs = query.toString();
  return poolPath(pool) + (qs ? `?${qs}` : '');
}

/** Filtered, sorted and search listings are not for the index; their links are still followed. */
export function robotsFor(pool: Pool, state: ListingState): string | null {
  return pool.kind === 'search' || hasFilters(state) || state.sort !== 'rec'
    ? 'noindex,follow'
    : null;
}
