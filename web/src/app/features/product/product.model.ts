import { Card, CardImage, Money } from '../../data/baskets.api';

export interface OptionChoice {
  id: number;
  label: string;
  /** Surcharge in cents, ex- and inc-VAT. The first choice of a group has 0. */
  extra: Money;
}

export interface OptionGroup {
  id: number;
  label: string;
  choices: OptionChoice[];
}

/** One group of the API's `spec_table`; `group: null` groups are untitled. A row without a label is a spec line. */
export interface SpecGroup {
  group: string | null;
  rows: { label: string | null; value: string }[];
}

/** `GET /api/products/{slug}` (api: ProductDetailResource): the Card plus the detail fields. */
export interface ProductDetail extends Card {
  description: string;
  /** Last day of an active promotion (YYYY-MM-DD), for `priceValidUntil`. */
  promo_ends_on?: string | null;
  warranty: string | null;
  spec_lines: string[];
  images: CardImage[];
  option_groups: OptionGroup[];
  spec_table: SpecGroup[];
  delivery: { in_stock: boolean; text: string };
  related: Card[];
  meta_title?: string | null;
  meta_description?: string | null;
}

/** The product lookup: found, renamed (the API's redirect hint) or not visible. */
export type ProductResult =
  | { kind: 'found'; product: ProductDetail }
  | { kind: 'renamed'; slug: string }
  | { kind: 'missing' };
