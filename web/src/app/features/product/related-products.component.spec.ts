import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Card } from '../../data/baskets.api';
import { RelatedProductsComponent } from './related-products.component';

const card = (id: number): Card => ({
  id,
  sku: `AX-${1000 + id}`,
  slug: `p-${id}`,
  name: `Продукт ${id}`,
  brand: { name: 'Dell', slug: 'dell' },
  category: { name: 'Монитори', slug: 'monitori' },
  short_spec: 'спец',
  in_stock: true,
  price: { selling: { ex_vat: 10000, inc_vat: 12000 }, regular: null, promo: false, badge: null },
  has_options: false,
  image: null,
});

function render(related: Card[]) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const f = TestBed.createComponent(RelatedProductsComponent);
  f.componentRef.setInput('related', related);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

describe('RelatedProductsComponent', () => {
  it('renders nothing when there are no related products', () => {
    const el = render([]);
    expect(el.querySelector('#more')).toBeNull();
    expect(el.querySelector('h2')).toBeNull();
  });

  it('renders "Подходящи допълнения" with one card per product', () => {
    const el = render([card(1), card(2), card(3), card(4)]);
    expect(el.querySelector('section#more h2')!.textContent).toBe('Подходящи допълнения');
    expect(el.querySelectorAll('astex-product-card')).toHaveLength(4);
  });
});
