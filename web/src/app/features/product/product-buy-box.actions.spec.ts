import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ShopConfig } from '../../core/pricing/pricing';
import { ShopConfigStore } from '../../core/pricing/shop-config.store';
import { BasketStore } from '../../data/basket.store';
import { FavoritesStore } from '../../data/favorites.store';
import { ProductBuyBoxComponent } from './product-buy-box.component';
import { ProductDetail } from './product.model';

const CONFIG = {
  vat_rate_bp: 2000,
  quantity_tiers: [
    { min_qty: 10, discount_bp: 500 },
    { min_qty: 5, discount_bp: 300 },
  ],
} as ShopConfig;

const product = (over: Partial<ProductDetail> = {}) =>
  ({
    id: 1,
    in_stock: true,
    warranty: '36 месеца',
    price: { selling: { ex_vat: 68900, inc_vat: 82680 }, regular: null, promo: false, badge: null },
    option_groups: [],
    ...over,
  }) as unknown as ProductDetail;

function setup(p: ProductDetail, opts: { cartOk?: boolean; favorite?: boolean } = {}) {
  const favorite = signal(opts.favorite ?? false);
  const basket = {
    addToCart: vi.fn().mockResolvedValue(opts.cartOk ?? true),
    addToQuote: vi.fn().mockResolvedValue(true),
  };
  const favorites = {
    isFavorite: () => favorite(),
    toggleFavorite: vi.fn().mockImplementation(async () => favorite.update((v) => !v)),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ShopConfigStore, useValue: { config: signal(CONFIG) } },
      { provide: BasketStore, useValue: basket },
      { provide: FavoritesStore, useValue: favorites },
    ],
  });
  const fixture = TestBed.createComponent(ProductBuyBoxComponent);
  fixture.componentRef.setInput('product', p);
  fixture.componentRef.setInput('selectedChoiceIds', [2, 3]);
  const reload = vi.fn();
  fixture.componentInstance.reload.subscribe(reload);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const button = (text: string) =>
    [...el.querySelectorAll<HTMLElement>('button, a')].find((b) =>
      b.textContent!.includes(text),
    ) as HTMLButtonElement;
  return { fixture, el, basket, favorites, reload, button };
}

describe('ProductBuyBoxComponent actions', () => {
  it('adds to the cart with the product, choice ids and quantity', async () => {
    const { fixture, el, basket, button, reload } = setup(product());
    el.querySelector<HTMLButtonElement>('button[aria-label="Увеличи количеството"]')!.click();
    fixture.detectChanges();
    button('Добави в количката').click();
    await fixture.whenStable();
    expect(basket.addToCart).toHaveBeenCalledWith(1, [2, 3], 2);
    expect(reload).not.toHaveBeenCalled();
  });

  it('disables the cart button while the request is in flight', async () => {
    const { fixture, basket, button } = setup(product());
    let finish!: (v: boolean) => void;
    basket.addToCart.mockReturnValue(new Promise<boolean>((r) => (finish = r)));
    button('Добави в количката').click();
    fixture.detectChanges();
    expect(button('Добави в количката').disabled).toBe(true);
    finish(true);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(button('Добави в количката').disabled).toBe(false);
  });

  it('asks the page to reload the product after a refused add (422)', async () => {
    const { fixture, button, reload } = setup(product(), { cartOk: false });
    button('Добави в количката').click();
    await fixture.whenStable();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('shows the ask link instead of the cart button for an on-request product', () => {
    const { el, button } = setup(product({ in_stock: false }));
    expect(el.textContent).not.toContain('Добави в количката');
    const link = button('Попитай за наличност') as unknown as HTMLAnchorElement;
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toContain('#product-question');
  });

  it('adds to the quote, also for an on-request product', async () => {
    const { fixture, basket, button } = setup(product({ in_stock: false }));
    const quote = button('Добави в запитване');
    expect(quote.getAttribute('aria-label')).toBe('Добави в запитване за оферта');
    quote.click();
    await fixture.whenStable();
    expect(basket.addToQuote).toHaveBeenCalledWith({ productId: 1, choiceIds: [2, 3], qty: 1 });
  });

  it('toggles the favorite text and aria-pressed from the store', async () => {
    const { fixture, favorites, button } = setup(product());
    expect(button('Добави в любими').textContent!.trim()).toBe('♡ Добави в любими');
    expect(button('Добави в любими').getAttribute('aria-pressed')).toBe('false');
    button('Добави в любими').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(favorites.toggleFavorite).toHaveBeenCalledWith(1);
    expect(button('В любими').textContent!.trim()).toBe('♥ В любими');
    expect(button('В любими').getAttribute('aria-pressed')).toBe('true');
  });

  it('shows the notes after the tier table, with the warranty fallback', () => {
    const withWarranty = setup(product());
    const notes = [...withWarranty.el.querySelectorAll('.note')].map((n) => n.textContent);
    expect(notes).toEqual([
      'Фактура за всяка поръчка, плащане по банков път.',
      'Гаранция / срок: 36 месеца.',
    ]);
    const tiers = withWarranty.el.querySelector('.tiers')!;
    expect(
      tiers.compareDocumentPosition(withWarranty.el.querySelector('.note')!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    TestBed.resetTestingModule();
    const without = setup(product({ warranty: null }));
    expect(without.el.querySelectorAll('.note')[1].textContent).toBe(
      'Гаранция / срок: Уточнява се.',
    );
  });
});
