import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { VatModeService } from '../../core/vat-mode.service';
import { BasketTotals } from '../../data/baskets.api';
import { CartSummaryComponent } from './cart-summary.component';

const TOTALS: BasketTotals = {
  count: 1,
  subtotal: { ex_vat: 68900 },
  vat: { ex_vat: 13780 },
  total: { inc_vat: 82680 },
};

const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim();

/** A flex row's cells joined by a space (the markup has no whitespace between them). */
const row = (el: Element | undefined) => [...(el?.children ?? [])].map(text).join(' ');

function render(inputs: Record<string, unknown> = {}) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const f = TestBed.createComponent(CartSummaryComponent);
  f.componentRef.setInput('totals', TOTALS);
  for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
  f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement };
}

describe('CartSummaryComponent', () => {
  it('shows goods and VAT excl. VAT and the total incl. VAT', () => {
    const { el } = render({ shippingCents: 590 });
    expect(text(el.querySelector('h2'))).toBe('Обобщение');
    const lines = [...el.querySelectorAll('.summary-line')].map(row);
    expect(lines[0]).toBe('Стоки без ДДС 689,00 €');
    expect(lines[1]).toBe('ДДС (20%) 137,80 €');
    expect(row(el.querySelector('.summary-total')!)).toBe('Общо с ДДС 826,80 €');
  });

  it('does not follow the VAT switch', () => {
    const { f, el } = render({ shippingCents: 590 });
    const before = text(el);
    TestBed.inject(VatModeService).toggle(true);
    f.detectChanges();
    expect(text(el)).toBe(before);
    TestBed.inject(VatModeService).toggle(false);
  });

  it('says what delivery will cost, from the shop config', () => {
    const { el } = render({ shippingCents: 590 });
    expect(row(el.querySelectorAll('.summary-line')[2])).toBe(
      'Доставка от 5,90 € без ДДС, изчислява се в поръчката',
    );
  });

  it('leaves the amount out until the shop config has loaded', () => {
    const { el } = render({ shippingCents: null });
    expect(row(el.querySelectorAll('.summary-line')[2])).toBe('Доставка изчислява се в поръчката');
  });

  it('links to the checkout and the catalog and shows the payment note', () => {
    const { el } = render();
    const checkout = el.querySelector('a[href="/porachka"]')!;
    expect(text(checkout)).toBe('Продължи към поръчка');
    expect(text(el.querySelector('a[href="/katalog"]'))).toBe('Продължи пазаруването');
    expect(text(el.querySelector('.summary-note'))).toBe(
      'Детайли за плащането и доставката при потвърждение.',
    );
    expect(el.querySelector('.nothing')).toBeNull();
  });

  it('turns the checkout into a disabled-looking link that does not navigate', () => {
    const { el } = render({ canCheckout: false });
    expect(el.querySelector('a[href="/porachka"]')).toBeNull();
    const disabled = el.querySelector<HTMLAnchorElement>('a[aria-disabled="true"]')!;
    expect(text(disabled)).toBe('Продължи към поръчка');
    expect(disabled.getAttribute('tabindex')).toBe('-1');
    expect(disabled.hasAttribute('href')).toBe(false);
    expect(text(el.querySelector('.nothing'))).toBe('Няма продукти за поръчка.');
  });
});
