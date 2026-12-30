import { PLATFORM_ID } from '@angular/core';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ToastService } from '../core/toast/toast.service';
import { ShopConfigStore } from '../core/pricing/shop-config.store';
import { BASKET_MESSAGES } from './basket.messages';
import { BasketStore, EMPTY_BASKETS } from './basket.store';
import { FavoritesStore } from './favorites.store';
import {
  HTTP_PROVIDERS,
  SHOP_CONFIG,
  ax1001Line,
  eventually,
  respond,
  stateWith,
} from './basket.testing';

function setup(platform: 'browser' | 'server' = 'browser') {
  TestBed.configureTestingModule({
    providers: [...HTTP_PROVIDERS, { provide: PLATFORM_ID, useValue: platform }],
  });
  const ctrl = TestBed.inject(HttpTestingController);
  const store = TestBed.inject(BasketStore);
  TestBed.inject(ShopConfigStore);
  ctrl.expectOne('/api/shop-config').flush(SHOP_CONFIG);
  return {
    ctrl,
    store,
    toast: TestBed.inject(ToastService),
    favorites: TestBed.inject(FavoritesStore),
  };
}

describe('BasketStore', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('load() fills the signals', async () => {
    const { ctrl, store } = setup();
    const done = store.load();
    await respond(
      ctrl,
      'GET',
      '/api/baskets',
      stateWith([ax1001Line(1, 5), ax1001Line(2, 2)], [7]),
    );
    await done;

    expect(store.loaded()).toBe(true);
    expect(store.cartLines().length).toBe(2);
    expect(store.cartCount()).toBe(7);
    expect(TestBed.inject(FavoritesStore).favoritesCount()).toBe(1);
  });

  it('load() records a failure and clears it on the next success', async () => {
    const { ctrl, store } = setup();
    const failed = store.load();
    await respond(ctrl, 'GET', '/api/baskets', {}, { status: 500, statusText: 'x' });
    await failed;
    expect(store.loaded()).toBe(true);
    expect(store.loadFailed()).toBe(true);

    const again = store.load();
    await respond(ctrl, 'GET', '/api/baskets', stateWith([ax1001Line(1, 1)]));
    await again;
    expect(store.loadFailed()).toBe(false);
  });

  it('load() sends nothing on the server and keeps the empty state', async () => {
    const { ctrl, store } = setup('server');
    await store.load();

    ctrl.expectNone('/api/baskets');
    expect(store.state()).toEqual(EMPTY_BASKETS);
    expect(store.cartCount()).toBe(0);
  });

  it('load() failure keeps the empty state and shows no toast', async () => {
    const { ctrl, store, toast } = setup();
    const done = store.load();
    await respond(ctrl, 'GET', '/api/baskets', {}, { status: 500, statusText: 'Error' });
    await done;

    expect(store.cartCount()).toBe(0);
    expect(toast.message()).toBeNull();
    expect(store.loaded()).toBe(true);
  });

  it('addToCart replaces the state and toasts', async () => {
    const { ctrl, store, toast } = setup();
    const done = store.addToCart(1, [2, 3], 5);
    const sent = await respond(ctrl, 'POST', '/api/cart/items', stateWith([ax1001Line(1, 5)]));

    expect(await done).toBe(true);
    expect(sent.body).toEqual({ product_id: 1, choice_ids: [2, 3], qty: 5 });
    expect(store.cartCount()).toBe(5);
    expect(toast.message()).toBe(BASKET_MESSAGES.addedToCart);
  });

  it('addToQuote with a pack sends pack_id and toasts', async () => {
    const { ctrl, store, toast } = setup();
    const done = store.addToQuote({ packId: 3 });
    const sent = await respond(ctrl, 'POST', '/api/quote/items', EMPTY_BASKETS);

    expect(await done).toBe(true);
    expect(sent.body).toEqual({ pack_id: 3, qty: 1 });
    expect(toast.message()).toBe(BASKET_MESSAGES.addedToQuote);
  });

  it('addToCart 422 toasts the server message and leaves the state alone', async () => {
    const { ctrl, store, toast } = setup();
    const message = 'Продуктът е по заявка. Свържете се с нас за повече информация.';
    const done = store.addToCart(8);
    await respond(
      ctrl,
      'POST',
      '/api/cart/items',
      { message, errors: { product_id: [message] } },
      { status: 422, statusText: 'Unprocessable' },
    );

    expect(await done).toBe(false);
    expect(toast.message()).toBe(message);
    expect(store.state()).toEqual(EMPTY_BASKETS);
  });

  it('other failures toast the generic text', async () => {
    const { ctrl, store, toast } = setup();
    const done = store.addToCart(1);
    await respond(
      ctrl,
      'POST',
      '/api/cart/items',
      { message: 'x' },
      { status: 500, statusText: 'Error' },
    );
    await done;

    expect(toast.message()).toBe(BASKET_MESSAGES.genericError);
  });

  it('429 toasts the server message', async () => {
    const { ctrl, store, toast } = setup();
    const done = store.addToCart(1);
    await respond(
      ctrl,
      'POST',
      '/api/cart/items',
      { message: 'Твърде много заявки. Опитайте отново след малко.' },
      { status: 429, statusText: 'Too Many' },
    );
    await done;

    expect(toast.message()).toBe('Твърде много заявки. Опитайте отново след малко.');
  });

  describe('badge counts with unavailable lines', () => {
    const gone = (id: number) => ({
      ...ax1001Line(id, 3),
      available: false,
      pricing: null,
      product: { ...ax1001Line(id, 3).product!, slug: null },
      unavailable_reason: 'Продуктът не е наличен.',
    });

    async function loaded(lines = [ax1001Line(1, 2), gone(2)], favoriteIds = [7]) {
      const { ctrl, store, favorites } = setup();
      const done = store.load();
      await respond(ctrl, 'GET', '/api/baskets', stateWith(lines, favoriteIds));
      await done;
      return { ctrl, store, favorites };
    }

    it('the cart badge counts only available lines, but the cart keeps the unavailable one', async () => {
      const { store } = await loaded();
      expect(store.cartLines().length).toBe(2);
      expect(store.cartCount()).toBe(2);
    });

    it('stays correct after an optimistic qty change and after a removal', async () => {
      const { ctrl, store } = await loaded();

      const changed = store.setQty('cart', 1, 6);
      expect(store.cartCount()).toBe(6);
      expect(store.cartLines().find((l) => l.id === 2)!.qty).toBe(3);
      await respond(ctrl, 'PATCH', '/api/cart/items/1', stateWith([ax1001Line(1, 6), gone(2)]));
      await changed;
      expect(store.cartCount()).toBe(6);

      const removed = store.remove('cart', 1);
      expect(store.cartCount()).toBe(0);
      expect(store.cartLines().length).toBe(1);
      await respond(ctrl, 'DELETE', '/api/cart/items/1', stateWith([gone(2)]));
      await removed;
      expect(store.cartCount()).toBe(0);
    });

    it('the favorites badge counts the visible favorites the server sent, and a pending removal', async () => {
      const { ctrl, store, favorites } = await loaded([], [7, 8]);
      expect(favorites.favoritesCount()).toBe(2);
      expect(favorites.favorites().map((c) => c.id)).toEqual([7, 8]);

      const done = favorites.toggleFavorite(7);
      expect(favorites.favoritesCount()).toBe(1);
      await respond(ctrl, 'DELETE', '/api/favorites/7', stateWith([], [8]));
      await done;
      expect(favorites.favoritesCount()).toBe(1);
      expect(store.state().favorites.count).toBe(1);
    });

    it('a favorite the server stopped listing (archived product) leaves the badge and the list on the next load', async () => {
      const { ctrl, store, favorites } = await loaded([], [7, 8]);
      const again = store.reload();
      await respond(ctrl, 'GET', '/api/baskets', stateWith([], [7]));
      await again;
      expect(favorites.favoritesCount()).toBe(1);
      expect(favorites.favorites().map((c) => c.id)).toEqual([7]);
    });
  });

  describe('with a loaded cart', () => {
    async function loaded() {
      const ctx = setup();
      const done = ctx.store.load();
      await respond(ctx.ctrl, 'GET', '/api/baskets', stateWith([ax1001Line(1, 4)]));
      await done;
      return ctx;
    }

    it('setQty is optimistic: crossing the tier re-prices at once, then the server replaces it', async () => {
      const { ctrl, store } = await loaded();
      expect(store.cartLines()[0].pricing!.unit.ex_vat).toBe(75900);

      const done = store.setQty('cart', 1, 5);

      // Before any response: 75 900 → 73 623 (−3 %), line 368 115, VAT 73 623.
      const line = store.cartLines()[0];
      expect(line.qty).toBe(5);
      expect(line.pricing!.tier_factor_bp).toBe(9700);
      expect(line.pricing!.unit.ex_vat).toBe(73623);
      expect(line.pricing!.line.ex_vat).toBe(368115);
      expect(store.cartCount()).toBe(5);
      expect(store.cart().totals.vat.ex_vat).toBe(73623);
      expect(store.cart().totals.total.inc_vat).toBe(441738);

      const server = stateWith([ax1001Line(1, 5)]);
      server.cart.items[0].product!.name = 'Сървърно име';
      await respond(ctrl, 'PATCH', '/api/cart/items/1', server);
      await done;

      expect(store.cartLines()[0].product!.name).toBe('Сървърно име');
    });

    it('setQty failure rolls back to the server state and toasts', async () => {
      const { ctrl, store, toast } = await loaded();

      const done = store.setQty('cart', 1, 9);
      expect(store.cartCount()).toBe(9);
      await respond(ctrl, 'PATCH', '/api/cart/items/1', {}, { status: 500, statusText: 'Error' });

      expect(await done).toBe(false);
      expect(store.cartCount()).toBe(4);
      expect(store.cartLines()[0].pricing!.unit.ex_vat).toBe(75900);
      expect(toast.message()).toBe(BASKET_MESSAGES.genericError);
    });

    it('remove is optimistic and a quantity below 1 removes the line', async () => {
      const { ctrl, store } = await loaded();

      const done = store.setQty('cart', 1, 0);
      expect(store.cartLines()).toEqual([]);
      expect(store.cartCount()).toBe(0);
      await respond(ctrl, 'DELETE', '/api/cart/items/1', EMPTY_BASKETS);
      await done;

      expect(store.cartLines()).toEqual([]);
    });

    it('serialises writes and applies only the latest response', async () => {
      const { ctrl, store } = await loaded();

      const first = store.setQty('cart', 1, 5);
      const second = store.setQty('cart', 1, 10);
      expect(store.cartLines()[0].qty).toBe(10);

      // Only the first request is on the wire.
      const firstReq = await eventually(() => {
        ctrl.match('/sanctum/csrf-cookie').forEach((r) => r.flush(''));
        return ctrl.expectOne('/api/cart/items/1');
      });
      expect(firstReq.request.body).toEqual({ qty: 5 });
      firstReq.flush(stateWith([ax1001Line(1, 5)]));
      await first;

      // The stale answer for qty 5 must not flicker onto the screen.
      expect(store.cartLines()[0].qty).toBe(10);

      await respond(ctrl, 'PATCH', '/api/cart/items/1', stateWith([ax1001Line(1, 10)]));
      await second;

      expect(store.cartLines()[0].qty).toBe(10);
      expect(store.cartLines()[0].pricing!.unit.ex_vat).toBe(72105);
    });

    it('a 419 resets the CSRF token and retries once', async () => {
      const { ctrl, store } = await loaded();

      const done = store.addToCart(1, [2, 3], 1);
      await respond(ctrl, 'POST', '/api/cart/items', {}, { status: 419, statusText: 'Expired' });
      // ApiService fetches a fresh cookie, then repeats the call.
      await respond(ctrl, 'POST', '/api/cart/items', stateWith([ax1001Line(1, 5)]));

      expect(await done).toBe(true);
      expect(store.cartCount()).toBe(5);
    });
  });

  describe('favorites', () => {
    it('toggle on is optimistic, confirmed by the server, and toasts', async () => {
      const { ctrl, favorites, toast } = setup();
      expect(favorites.isFavorite(7)).toBe(false);

      const done = favorites.toggleFavorite(7);
      expect(favorites.isFavorite(7)).toBe(true);
      expect(favorites.favoritesCount()).toBe(1);
      await respond(ctrl, 'POST', '/api/favorites/7', stateWith([], [7]));

      expect(await done).toBe(true);
      expect(favorites.isFavorite(7)).toBe(true);
      expect(toast.message()).toBe(BASKET_MESSAGES.favoriteOn);
    });

    it('toggle off removes it and toasts', async () => {
      const { ctrl, store, favorites, toast } = setup();
      const loading = store.load();
      await respond(ctrl, 'GET', '/api/baskets', stateWith([], [7, 8]));
      await loading;
      expect(favorites.favoritesCount()).toBe(2);

      const done = favorites.toggleFavorite(7);
      expect(favorites.isFavorite(7)).toBe(false);
      expect(favorites.favoritesCount()).toBe(1);
      await respond(ctrl, 'DELETE', '/api/favorites/7', stateWith([], [8]));
      await done;

      expect(toast.message()).toBe(BASKET_MESSAGES.favoriteOff);
      expect(favorites.favoritesCount()).toBe(1);
    });

    it('a failed toggle rolls back and toasts the error instead', async () => {
      const { ctrl, favorites, toast } = setup();

      const done = favorites.toggleFavorite(7);
      expect(favorites.isFavorite(7)).toBe(true);
      await respond(
        ctrl,
        'POST',
        '/api/favorites/7',
        { message: 'Продуктът не е наличен.' },
        { status: 422, statusText: 'Unprocessable' },
      );

      expect(await done).toBe(false);
      expect(favorites.isFavorite(7)).toBe(false);
      expect(toast.message()).toBe('Продуктът не е наличен.');
    });
  });
});
