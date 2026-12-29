import { Card } from '../../data/baskets.api';

/** Card fixtures for the product component specs (only spec files import this). */
export function card(over: Partial<Card> = {}): Card {
  return {
    id: 9,
    sku: 'AX-1009',
    slug: 'monitor-ax-1009',
    name: 'Монитор 24"',
    brand: { name: 'Dell', slug: 'dell' },
    category: { name: 'Монитори', slug: 'monitori' },
    short_spec: 'Full HD · IPS',
    in_stock: true,
    price: {
      selling: { ex_vat: 11815, inc_vat: 14178 },
      regular: null,
      promo: false,
      badge: null,
    },
    has_options: false,
    image: {
      alt: 'Монитор',
      thumb: '/t.webp',
      card: '/c.webp',
      full: '/f.webp',
      width: 512,
      height: 512,
    },
    ...over,
  };
}
