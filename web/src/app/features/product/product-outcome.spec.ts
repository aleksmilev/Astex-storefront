import { resolveProductOutcome } from './product-outcome';
import { ProductDetail } from './product.model';

describe('resolveProductOutcome', () => {
  it('renders a found product', () => {
    const product = { id: 1, slug: 'a-ax-1' } as ProductDetail;
    expect(resolveProductOutcome({ kind: 'found', product })).toEqual({ kind: 'render', product });
  });

  it('redirects a renamed product to its new slug', () => {
    expect(resolveProductOutcome({ kind: 'renamed', slug: 'novo-ax-1' })).toEqual({
      kind: 'redirect',
      url: '/produkt/novo-ax-1',
    });
  });

  it('reports a missing product as not found', () => {
    expect(resolveProductOutcome({ kind: 'missing' })).toEqual({ kind: 'notFound' });
  });
});
