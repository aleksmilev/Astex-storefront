import { Meta } from '@angular/platform-browser';
import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { BasketStore, EMPTY_BASKETS } from '../../data/basket.store';
import { BasketLine } from '../../data/baskets.api';
import { totalsOf } from '../../data/basket.math';
import { SHOP_CONFIG, ax1001Line } from '../../data/basket.testing';
import { ShopConfigStore } from '../../core/pricing/shop-config.store';
import { card } from '../../shared/product/product.spec-helpers';
import { CatalogApi } from '../catalog/catalog-api.service';
import { CartPage } from './cart.page';

function gone(id: number): BasketLine {
  return { ...ax1001Line(id, 1), available: false, product: null, pricing: null };
}

function setup(lines: BasketLine[], opts: { loaded?: boolean; failed?: boolean } = {}) {
  const cartLines = signal(lines);
  const loaded = signal(opts.loaded ?? true);
  const loadFailed = signal(opts.failed ?? false);
  const load = vi.fn().mockImplementation(() => {
    loadFailed.set(false);
    return Promise.resolve();
  });
  const recommended = vi.fn().mockReturnValue(of([card({ id: 5 })]));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: BasketStore,
        useValue: {
          cartLines,
          cart: computed(() => ({ totals: totalsOf(cartLines(), SHOP_CONFIG) })),
          loaded,
          loadFailed,
          load,
          // read by FavoritesStore, which the recommended cards use
          state: signal(EMPTY_BASKETS),
          pendingFavorites: signal(new Map()),
        },
      },
      { provide: ShopConfigStore, useValue: { config: signal(SHOP_CONFIG) } },
      { provide: CatalogApi, useValue: { recommended } },
    ],
  });
  const f = TestBed.createComponent(CartPage);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  return { f, el, cartLines, loaded, load, recommended };
}

const subtitle = (el: HTMLElement) => el.querySelector('.customer-page-head p')?.textContent;

describe('CartPage', () => {
  it('shows the empty state and recommendations for an empty cart', async () => {
    const { f, el, recommended } = setup([]);
    await f.whenStable();
    f.detectChanges();

    expect(el.querySelector('h1')!.textContent).toBe('Количка');
    expect(subtitle(el)).toBe('Прегледайте избраните от вас продукти.');
    expect(el.querySelector('astex-customer-empty h2')!.textContent).toBe('Количката е празна');
    expect(el.querySelector('astex-customer-empty p')!.textContent).toBe(
      'Добавете нужните продукти от каталога, за да продължите към поръчка.',
    );
    expect(el.querySelector('astex-customer-empty a')!.getAttribute('href')).toBe('/katalog');
    expect(el.querySelector('astex-checkout-steps')).toBeNull();
    expect(el.querySelector('.customer-cart-layout')).toBeNull();
    expect(recommended).toHaveBeenCalledWith([]);
    expect(el.querySelector('astex-recommended-products h2')!.textContent).toBe('Разгледайте още');
  });

  it('shows the steps and the layout, and a plural subtitle, when there are lines', () => {
    const { el } = setup([ax1001Line(1, 5), ax1001Line(2, 2)]);
    expect(subtitle(el)).toBe('7 продукта във вашата количка');
    expect(el.querySelector('astex-checkout-steps [aria-current="step"]')!.textContent).toContain(
      'Количка',
    );
    expect(el.querySelector('.customer-cart-layout')).not.toBeNull();
    expect(el.querySelector('astex-customer-empty')).toBeNull();
  });

  it('fills the summary from the cart totals, and only available lines count', () => {
    const { el } = setup([ax1001Line(1, 1), gone(2)]);
    const summary = el.querySelector('astex-cart-summary')!;
    expect(summary.querySelector('a[href="/porachka"]')).not.toBeNull();
    const lines = [...summary.querySelectorAll('.summary-line strong')].map((e) => e.textContent);
    expect(lines).toEqual(['759,00 €', '151,80 €']);
    expect(summary.querySelector('.summary-total strong')!.textContent).toBe('910,80 €');
  });

  it('disables the checkout link when no line can be ordered', () => {
    const { el } = setup([gone(1)]);
    expect(el.querySelector('astex-cart-summary a[href="/porachka"]')).toBeNull();
    expect(el.querySelector('astex-cart-summary [aria-disabled="true"]')).not.toBeNull();
  });

  it('uses the singular for one product', () => {
    expect(subtitle(setup([ax1001Line(1, 1)]).el)).toBe('1 продукт във вашата количка');
  });

  it('counts only available lines, and a cart with only unavailable lines is not empty', () => {
    const { el } = setup([gone(1)]);
    expect(subtitle(el)).toBe('Прегледайте избраните от вас продукти.');
    expect(el.querySelector('astex-customer-empty')).toBeNull();
    expect(el.querySelector('.customer-cart-layout')).not.toBeNull();
  });

  it('excludes the cart product ids from the recommendations', async () => {
    const { f, recommended } = setup([ax1001Line(1, 1), gone(2)]);
    await f.whenStable();
    expect(recommended).toHaveBeenCalledTimes(1);
    expect(recommended).toHaveBeenCalledWith([1]);
  });

  it('shows a skeleton until the first basket response', () => {
    const { f, el, loaded } = setup([], { loaded: false });
    expect(el.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(el.querySelector('astex-customer-empty')).toBeNull();
    expect(el.querySelector('astex-recommended-products')).toBeNull();

    loaded.set(true);
    f.detectChanges();
    expect(el.querySelector('[aria-busy="true"]')).toBeNull();
    expect(el.querySelector('astex-customer-empty')).not.toBeNull();
  });

  it('shows an error panel with a retry that loads again', async () => {
    const { f, el, load } = setup([], { failed: true });
    expect(el.querySelector('[role="alert"]')!.textContent).toContain(
      'Количката не може да бъде заредена. Опитайте отново.',
    );
    expect(el.querySelector('astex-customer-empty')).toBeNull();

    el.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    await f.whenStable();
    f.detectChanges();

    expect(load).toHaveBeenCalledTimes(1);
    expect(el.querySelector('[role="alert"]')).toBeNull();
    expect(el.querySelector('astex-customer-empty')).not.toBeNull();
  });

  it('focuses the h1 after the last line was removed', async () => {
    const { f, el, cartLines } = setup([ax1001Line(1, 1)]);
    document.body.append(el);
    const table = f.debugElement.query((d) => d.name === 'astex-cart-table');
    cartLines.set([]);
    table.triggerEventHandler('lastRemoved', undefined);
    await f.whenStable();
    f.detectChanges();
    f.detectChanges();
    expect(document.activeElement).toBe(el.querySelector('h1'));
    el.remove();
  });

  it('is noindex while open and clears it afterwards', () => {
    const { f } = setup([]);
    const meta = TestBed.inject(Meta);
    expect(meta.getTag('name="robots"')!.content).toBe('noindex');
    f.destroy();
    expect(meta.getTag('name="robots"')).toBeNull();
  });
});
