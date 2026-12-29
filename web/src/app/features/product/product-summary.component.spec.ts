import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ProductSummaryComponent } from './product-summary.component';
import { ProductDetail } from './product.model';

const product = {
  sku: 'AX-1001',
  name: 'Lenovo ThinkPad E16',
  brand: { name: 'Lenovo', slug: 'lenovo' },
  spec_lines: ['Core Ultra 5', '16 GB RAM'],
  option_groups: [],
} as unknown as ProductDetail;

describe('ProductSummaryComponent', () => {
  it('shows brand, code, h1, spec bullets and the specs link', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(ProductSummaryComponent);
    fixture.componentRef.setInput('product', product);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.product-brand')!.textContent!.replace(/\s+/g, ' ').trim()).toBe(
      'Lenovo · Код: AX-1001',
    );
    expect(el.querySelector('h1')!.textContent).toBe('Lenovo ThinkPad E16');
    expect([...el.querySelectorAll('.detail-specs li')].map((l) => l.textContent)).toEqual([
      'Core Ultra 5',
      '16 GB RAM',
    ]);
    const link = el.querySelector('a.detail-link') as HTMLAnchorElement;
    expect(link.textContent).toBe('Виж всички характеристики ↓');
    expect(link.getAttribute('href')).toContain('#spec');
    expect(el.querySelector('fieldset')).toBeNull();
  });
});
