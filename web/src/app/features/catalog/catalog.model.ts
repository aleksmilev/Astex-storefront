import { Card } from '../../data/baskets.api';

/** What a listing shows: all products, one category, the promotions or the search results. */
export type Pool =
  | { kind: 'all' }
  | { kind: 'category'; slug: string }
  | { kind: 'promo' }
  | { kind: 'search'; q: string };

export type Availability = 'in_stock' | 'on_request';
export type PriceBand = 'lt100' | '100-499' | '500-999' | 'gte1000';
export type SortKey = 'rec' | 'price_asc' | 'price_desc';

/** The filter, sort and page state of a listing. It lives in the URL (see `listing-query.ts`). */
export interface ListingState {
  availability: Availability[];
  price: PriceBand[];
  /** Brand slugs. */
  brand: string[];
  /** Attribute key → selected values (as stored, e.g. `15,6"`). */
  attr: Record<string, string[]>;
  sort: SortKey;
  page: number;
}

/** A facet group id: `availability`, `price`, `brand` or `attr.<key>` (the API's facet keys). */
export type FacetKey = string;

export interface FacetValue {
  /** The API value (`in_stock`, `100-499`, a brand slug, a stored attribute value). */
  value: string;
  label: string;
  count: number;
  /** True when at least one product of the unfiltered pool has this value (the API only returns such values). */
  in_pool: boolean;
}

export interface Facet {
  key: FacetKey;
  label: string;
  kind: 'availability' | 'price' | 'brand' | 'attribute';
  values: FacetValue[];
}

export interface ListingMeta {
  total: number;
  pool_total: number;
  page: number;
  per_page: number;
  last_page: number;
  /** The query as the API understood it (search pools). */
  query: string | null;
}

export interface ListingResponse {
  data: Card[];
  facets: Facet[];
  meta: ListingMeta;
}

export interface CategoryAttribute {
  key: string;
  label: string;
}

/** `GET /api/categories/{slug}` for a listing category. */
export interface CategoryHead {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  meta_title: string | null;
  meta_description: string | null;
  /** Filterable attributes in display order. */
  attributes: CategoryAttribute[];
  product_count: number;
}

/** What `getCategory()` tells the page to do. */
export type CategoryResult =
  | { kind: 'listing'; head: CategoryHead }
  | { kind: 'page'; path: string }
  | { kind: 'renamed'; slug: string }
  | { kind: 'missing' };

/** What the route resolver hands the page: the response together with the pool and state it was loaded for. */
export interface ListingData {
  pool: Pool;
  state: ListingState;
  response: ListingResponse;
}
