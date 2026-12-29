import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BasketStore } from '../../data/basket.store';
import { FavoritesStore } from '../../data/favorites.store';
import { ShopConfigStore } from '../../core/pricing/shop-config.store';
import { ShopConfig } from '../../core/pricing/pricing';
import { VatModeService } from '../../core/vat-mode.service';
import { ProductBuyBoxComponent } from './product-buy-box.component';
import { ProductDetail } from './product.model';

const CONFIG = {
  vat_rate_bp: 2000,
  quantity_tiers: [
    { min_qty: 10, discount_bp: 500 },
    { min_qty: 5, discount_bp: 300 },
  ],
} as ShopConfig;

const ax1001 = {
  id: 1,
  in_stock: true,
  price: { selling: { ex_vat: 68900, inc_vat: 82680 }, regular: null, promo: false, badge: null },
  option_groups: [
    {
      id: 1,
      label: 'Памет (RAM)',
      choices: [
        { id: 1, label: '16 GB', extra: { ex_vat: 0, inc_vat: 0 } },
        { id: 2, label: '32 GB', extra: { ex_vat: 7000, inc_vat: 8400 } },
      ],
    },
  ],
} as unknown as ProductDetail;

const ax1009 = {
  id: 9,
  in_stock: true,
  price: {
    selling: { ex_vat: 11815, inc_vat: 14178 },
    regular: { ex_vat: 13900, inc_vat: 16680 },
    promo: true,
    badge: '−15%',
  },
  option_groups: [],
} as unknown as ProductDetail;

function setup(product: ProductDetail, choices: number[] = []) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ShopConfigStore, useValue: { config: signal(CONFIG) } },
      { provide: BasketStore, useValue: {} },
      { provide: FavoritesStore, useValue: { isFavorite: () => false } },
    ],
  });
  const fixture = TestBed.createComponent(ProductBuyBoxComponent);
  fixture.componentRef.setInput('product', product);
  fixture.componentRef.setInput('selectedChoiceIds', choices);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const text = (sel: string) => el.querySelector(sel)?.textContent?.replace(/\s+/g, ' ').trim();
  const click = (label: string) => {
    el.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click();
    fixture.detectChanges();
  };
  return { fixture, el, text, click, vat: TestBed.inject(VatModeService) };
}

describe('ProductBuyBoxComponent', () => {
  // VatModeService.toggle() writes the astex_vat cookie; start every test ex-VAT.
  afterEach(() => (document.cookie = 'astex_vat=0; Path=/'));

  it('shows AX-1001 ex-VAT with the other mode, the table and the first row highlighted', () => {
    const { el, text } = setup(ax1001);
    expect(text('.price')).toBe('689,00 €');
    expect(text('.vat-label')).toBe('без ДДС');
    expect(text('.alt')).toBe('с ДДС: 826,80 € за брой');
    expect(text('.stock')).toBe('● В наличност');
    const rows = [...el.querySelectorAll('.tier')];
    expect(rows.map((r) => [...r.children].map((c) => c.textContent))).toEqual([
      ['1 – 4 бр.', '689,00 €'],
      ['5 – 9 бр. (−3%)', '668,33 €'],
      ['10 и повече бр. (−5%)', '654,55 €'],
    ]);
    expect(rows.map((r) => r.classList.contains('current'))).toEqual([true, false, false]);
    expect(text('.tiers-head')).toBe('Цена за количество');
  });

  it('disables "−" at 1, moves the highlight at 5 and 10 and updates the total', () => {
    const { fixture, el, text, click } = setup(ax1001);
    expect(
      el.querySelector<HTMLButtonElement>('button[aria-label="Намали количеството"]')!.disabled,
    ).toBe(true);
    for (let i = 0; i < 4; i++) click('Увеличи количеството');
    expect(text('astex-qty-stepper strong')).toBe('5');
    expect([...el.querySelectorAll('.tier')].map((r) => r.classList.contains('current'))).toEqual([
      false,
      true,
      false,
    ]);
    expect(text('.total strong')).toBe('3 341,65 €');
    expect(text('.total span')).toBe('Общо без ДДС');
    for (let i = 0; i < 5; i++) click('Увеличи количеството');
    expect([...el.querySelectorAll('.tier')].map((r) => r.classList.contains('current'))).toEqual([
      false,
      false,
      true,
    ]);
    expect(text('.price')).toBe('654,55 €');
    void fixture;
  });

  it('switches every price with the VAT mode', () => {
    const { fixture, el, text, vat } = setup(ax1001);
    vat.toggle(true);
    fixture.detectChanges();
    expect(text('.price')).toBe('826,80 €');
    expect(text('.vat-label')).toBe('с ДДС');
    expect(text('.alt')).toBe('без ДДС: 689,00 € за брой');
    expect(text('.total span')).toBe('Общо с ДДС');
    expect([...el.querySelectorAll('.tier strong')].map((s) => s.textContent)).toEqual([
      '826,80 €',
      '802,00 €',
      '785,46 €',
    ]);
  });

  it('adds the chosen option extras to every price', () => {
    const { text } = setup(ax1001, [2]);
    expect(text('.price')).toBe('759,00 €');
  });

  it('shows the old price and badge only with an active promotion', () => {
    const promo = setup(ax1009);
    expect(promo.text('.promo s')).toBe('139,00 €');
    expect(promo.text('.promo strong')).toBe('−15%');
    expect(promo.text('.price')).toBe('118,15 €');
    TestBed.resetTestingModule();
    expect(setup(ax1001).el.querySelector('.promo')).toBeNull();
  });

  it('shows "По заявка" for an on-request product', () => {
    expect(setup({ ...ax1001, in_stock: false } as ProductDetail).text('.stock')).toBe('По заявка');
  });
});
