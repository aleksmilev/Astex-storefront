import { ProductDetail, ProductResult } from './product.model';

/** What the product route does with a lookup (segment 10 rule 1). */
export type ProductOutcome =
  | { kind: 'render'; product: ProductDetail }
  | { kind: 'redirect'; url: string }
  | { kind: 'notFound' };

export function resolveProductOutcome(result: ProductResult): ProductOutcome {
  switch (result.kind) {
    case 'found':
      return { kind: 'render', product: result.product };
    case 'renamed':
      return { kind: 'redirect', url: `/produkt/${result.slug}` };
    case 'missing':
      return { kind: 'notFound' };
  }
}

export const NOT_FOUND_TITLE = 'Продуктът не е наличен';
