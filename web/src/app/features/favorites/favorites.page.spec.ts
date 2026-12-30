import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { VatModeService } from '../../core/vat-mode.service';
import { BasketStore } from '../../data/basket.store';
import { Card } from '../../data/baskets.api';
import { FavoritesStore } from '../../data/favorites.store';
import { card } from '../../shared/product/product.spec-helpers';
import { CatalogApi } from '../catalog/catalog-api.service';
import { FavoritesPage } from './favorites.page';

const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim();

function setup(cards: Card[], opts: { loaded?: boolean; failed?: boolean } = {}) {
  const favorites = signal(cards);
  const removed = signal<Set<number>>(new Set());
  const loaded = signal(opts.loaded ?? true);
  const loadFailed = signal(opts.failed ?? false);
  const load = vi.fn().mockImplementation(() => {
    loadFailed.set(false);
    return Promise.resolve();
  });
  const toggleFavorite = vi.fn().mockImplementation(async (id: number) => {
    removed.update((s) => new Set(s).add(id));
    return true;
  });
  const addToCart = vi.fn().mockResolvedValue(true);
  const recommended = vi.fn().mockReturnValue(of([]));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: BasketStore, useValue: { loaded, loadFailed, load, addToCart } },
      {
        provide: FavoritesStore,
        useValue: { favorites, isFavorite: (id: number) => !removed().has(id), toggleFavorite },
      },
      { provide: CatalogApi, useValue: { recommended } },
    ],
  });
  const f = TestBed.createComponent(FavoritesPage);
  f.detectChanges();
  document.body.append(f.nativeElement);
  return {
    f,
    el: f.nativeElement as HTMLElement,
    favorites,
    loaded,
    load,
    toggleFavorite,
    addToCart,
    recommended,
  };
}

const subtitle = (el: HTMLElement) => el.querySelector('.customer-page-head p')?.textContent;
const three = [card({ id: 1, slug: 'a' }), card({ id: 2, slug: 'b' }), card({ id: 3, slug: 'c' })];

afterEach(() => (document.body.innerHTML = ''));

describe('FavoritesPage', () => {
  it('shows the saved products with a plural subtitle and the action link', () => {
    const { el } = setup(three);
    expect(el.querySelector('h1')!.textContent).toBe('Любими продукти');
    expect(subtitle(el)).toBe('3 запазени продукта');
    expect(el.querySelectorAll('astex-favorite-card').length).toBe(3);
    const action = el.querySelector('.customer-page-head a')!;
    expect(text(action)).toBe('Продължи пазаруването');
    expect(action.getAttribute('href')).toBe('/katalog');
    expect(el.querySelector('astex-customer-empty')).toBeNull();
  });

  it('uses the singular for one product', () => {
    expect(subtitle(setup([three[0]]).el)).toBe('1 запазен продукт');
  });

  it('shows the empty state and the saving hint when there are none', () => {
    const { el } = setup([]);
    expect(subtitle(el)).toBe('Запазете интересните за вас предложения на едно място.');
    expect(el.querySelector('astex-customer-empty h2')!.textContent).toBe('Нямате любими продукти');
    expect(el.querySelector('astex-customer-empty p')!.textContent).toBe(
      'Натиснете сърцето до продукт, за да го запазите и намерите лесно по-късно.',
    );
    expect(el.querySelector('astex-customer-empty a')!.getAttribute('href')).toBe('/katalog');
  });

  it('asks for recommendations without the favorite ids', async () => {
    const { f, recommended } = setup(three);
    await f.whenStable();
    expect(recommended).toHaveBeenCalledWith([1, 2, 3]);
  });

  it('removes a card at once through the favorites store and focuses the next card', async () => {
    const { f, el, toggleFavorite } = setup(three);
    const buttons = [...el.querySelectorAll<HTMLButtonElement>('.saved-remove')];
    buttons[1].focus();
    buttons[1].click();
    await f.whenStable();
    f.detectChanges();
    f.detectChanges();

    expect(toggleFavorite).toHaveBeenCalledWith(2);
    expect(el.querySelectorAll('astex-favorite-card').length).toBe(2);
    expect(subtitle(el)).toBe('2 запазени продукта');
    expect(document.activeElement).toBe(buttons[2]);
  });

  it('focuses the previous card when the last one is removed', async () => {
    const { f, el } = setup(three);
    const buttons = [...el.querySelectorAll<HTMLButtonElement>('.saved-remove')];
    buttons[2].click();
    await f.whenStable();
    f.detectChanges();
    f.detectChanges();
    expect(document.activeElement).toBe(buttons[1]);
  });

  it('focuses the h1 and shows the empty state when the only card is removed', async () => {
    const { f, el } = setup([three[0]]);
    el.querySelector<HTMLButtonElement>('.saved-remove')!.click();
    await f.whenStable();
    f.detectChanges();
    f.detectChanges();
    expect(el.querySelector('astex-customer-empty')).not.toBeNull();
    expect(document.activeElement).toBe(el.querySelector('h1'));
  });

  it('shows a skeleton until the baskets have loaded, not the empty state', () => {
    const { f, el, loaded } = setup([], { loaded: false });
    expect(el.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(el.querySelector('astex-customer-empty')).toBeNull();
    loaded.set(true);
    f.detectChanges();
    expect(el.querySelector('astex-customer-empty')).not.toBeNull();
  });

  it('shows an error panel with a retry instead of a false empty state', async () => {
    const { f, el, load } = setup([], { failed: true });
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('не могат да бъдат заредени');
    expect(el.querySelector('astex-customer-empty')).toBeNull();
    el.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    await f.whenStable();
    f.detectChanges();
    expect(load).toHaveBeenCalledTimes(1);
    expect(el.querySelector('[role="alert"]')).toBeNull();
  });

  it('is noindex while open and clears it afterwards', () => {
    const { f } = setup([]);
    const meta = TestBed.inject(Meta);
    expect(meta.getTag('name="robots"')!.content).toBe('noindex');
    f.destroy();
    expect(meta.getTag('name="robots"')).toBeNull();
  });
});

describe('FavoriteCardComponent (inside the page)', () => {
  it('shows the card data, the real availability and the VAT-aware price', () => {
    const { f, el } = setup([card({ id: 1, slug: 'a', in_stock: true })]);
    const c = el.querySelector('astex-favorite-card')!;
    expect(text(c.querySelector('.product-brand'))).toBe('Dell');
    expect(text(c.querySelector('a.customer-product-name'))).toBe('Монитор 24"');
    expect(c.querySelector('a.customer-product-name')!.getAttribute('href')).toBe('/produkt/a');
    expect(text(c.querySelector('.muted'))).toBe('Full HD · IPS');
    expect(text(c.querySelector('.quick-stock'))).toBe('В наличност');
    expect(text(c.querySelector('astex-price .price'))).toBe('118,15 €');
    expect(text(c.querySelector('astex-price .vat-label'))).toBe('без ДДС');
    expect(text(c.querySelector('.customer-favorite-actions a'))).toBe('Детайли');

    TestBed.inject(VatModeService).toggle(true);
    f.detectChanges();
    expect(text(c.querySelector('astex-price .price'))).toBe('141,78 €');
    expect(text(c.querySelector('astex-price .vat-label'))).toBe('с ДДС');
    TestBed.inject(VatModeService).toggle(false);
  });

  it('adds one piece with the default options', () => {
    const { el, addToCart } = setup([card({ id: 4, slug: 'a' })]);
    const add = el.querySelector<HTMLButtonElement>('.customer-favorite-actions button')!;
    expect(text(add)).toBe('В количката');
    add.click();
    expect(addToCart).toHaveBeenCalledWith(4, [], 1);
  });

  it('disables «В количката» for an on-request product and shows «По заявка»', () => {
    const { el, addToCart } = setup([card({ id: 8, slug: 'a', in_stock: false })]);
    const add = el.querySelector<HTMLButtonElement>('.customer-favorite-actions button')!;
    expect(add.disabled).toBe(true);
    expect(text(el.querySelector('.quick-stock'))).toBe('По заявка');
    expect(el.querySelector('.quick-stock')!.classList.contains('available')).toBe(false);
    add.click();
    expect(addToCart).not.toHaveBeenCalled();
  });

  it('labels the remove button', () => {
    const { el } = setup([card({ id: 1 })]);
    expect(el.querySelector('.saved-remove')!.getAttribute('aria-label')).toBe(
      'Премахни от любими',
    );
  });
});
