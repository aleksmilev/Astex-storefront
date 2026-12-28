import { TestBed } from '@angular/core/testing';
import { VatModeService } from '../../../core/vat-mode.service';
import { PriceComponent } from './price.component';

function setup(inputs: Record<string, unknown>) {
  document.cookie = 'astex_vat=; Path=/; Max-Age=0';
  const fixture = TestBed.createComponent(PriceComponent);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const text = () => el.textContent!.replace(/\s+/g, ' ').trim();
  return { fixture, el, text, vat: TestBed.inject(VatModeService) };
}

describe('PriceComponent', () => {
  const price = { ex_vat: 104900, inc_vat: 125880 };

  it('shows the price without VAT by default, with the alternative line', () => {
    const { text } = setup({ price });
    expect(text()).toBe('1 049,00 € без ДДС с ДДС: 1 258,80 €');
  });

  it('switches main and alternative texts with the VAT mode', () => {
    const { fixture, text, vat } = setup({ price });
    vat.toggle(true);
    fixture.detectChanges();
    expect(text()).toBe('1 258,80 € с ДДС без ДДС: 1 049,00 €');
    vat.toggle(false);
  });

  it('renders the old price struck through, in the current mode', () => {
    const { fixture, el, text, vat } = setup({ price, old: { ex_vat: 123400, inc_vat: 148080 } });
    expect(el.querySelector('s.old-price')!.textContent).toBe('1 234,00 €');
    vat.toggle(true);
    fixture.detectChanges();
    expect(el.querySelector('s.old-price')!.textContent).toBe('1 480,80 €');
    expect(text()).toContain('1 258,80 €');
    vat.toggle(false);
  });

  it('can hide the alternative line and add "за брой"', () => {
    const hidden = setup({ price, showAlt: false });
    expect(hidden.text()).toBe('1 049,00 € без ДДС');
    const perUnit = setup({ price, perUnit: true });
    expect(perUnit.text()).toContain('с ДДС: 1 258,80 € за брой');
  });
});
