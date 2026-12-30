import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { ApiError, toApiError } from '../core/api/api.service';
import { isBrowser } from '../core/platform';
import { ShopConfigStore } from '../core/pricing/shop-config.store';
import { ToastService } from '../core/toast/toast.service';
import { BASKET_MESSAGES } from './basket.messages';
import { withQty, withoutLine } from './basket.math';
import { Basket, BasketKind, BasketsApi, BasketsState } from './baskets.api';

function emptyBasket(kind: BasketKind): Basket {
  return {
    kind,
    items: [],
    totals: { count: 0, subtotal: { ex_vat: 0 }, vat: { ex_vat: 0 }, total: { inc_vat: 0 } },
  };
}

/** What the server renders for a visitor with nothing in their baskets. SSR always starts from this. */
export const EMPTY_BASKETS: BasketsState = {
  cart: emptyBasket('cart'),
  quote: emptyBasket('quote'),
  favorites: { items: [], count: 0 },
};

/**
 * One reactive source of truth for the cart, the quote list and the favorites.
 *
 * - Browser only: `load()` does nothing on the server, so SSR renders zero badges and hydration matches.
 * - Every call to the server goes through one promise queue, so requests never overlap.
 * - Every write answers with the full state. A response replaces the local state only if no newer write was
 *   queued meanwhile, which stops quick clicks from flickering.
 * - Qty changes, removals and favorite toggles are optimistic and roll back to the last server state on
 *   failure. Adds are not optimistic: the server validates them.
 */
@Injectable({ providedIn: 'root' })
export class BasketStore {
  private readonly api = inject(BasketsApi);
  private readonly toast = inject(ToastService);
  private readonly shop = inject(ShopConfigStore);
  private readonly browser = isBrowser();

  private readonly current = signal<BasketsState>(EMPTY_BASKETS);
  private readonly overlay = signal<ReadonlyMap<number, boolean>>(new Map());

  /** The last state the server confirmed, even if a newer write kept it off the screen. */
  private confirmed: BasketsState = EMPTY_BASKETS;
  private queue: Promise<unknown> = Promise.resolve();
  private latest = 0;

  readonly state = this.current.asReadonly();
  readonly loaded = signal(false);
  /** The last `load()` failed: the empty state then means "unknown", not "empty" (the cart page shows a retry). */
  readonly loadFailed = signal(false);

  readonly cart = computed(() => this.current().cart);
  readonly quote = computed(() => this.current().quote);
  readonly cartLines = computed(() => this.cart().items);
  readonly quoteLines = computed(() => this.quote().items);
  /** Σ qty of the available cart lines (the header badge). */
  readonly cartCount = computed(() => this.cart().totals.count);

  /** Favorite toggles the server has not confirmed yet: product id → wanted state. Read by FavoritesStore. */
  readonly pendingFavorites = this.overlay.asReadonly();

  /** Loads the baskets. Browser only. Failures leave the empty state (a missing basket is not an error to show). */
  load(): Promise<void> {
    if (!this.browser) {
      return Promise.resolve();
    }
    return this.enqueue(() => this.api.load(), { silent: true }).then((ok) => {
      this.loadFailed.set(!ok);
      this.loaded.set(true);
    });
  }

  reload(): Promise<void> {
    return this.load();
  }

  async addToCart(productId: number, choiceIds: number[] = [], qty = 1): Promise<boolean> {
    const ok = await this.enqueue(() =>
      this.api.add('cart', { product_id: productId, choice_ids: choiceIds, qty }),
    );
    if (ok) this.toast.show(BASKET_MESSAGES.addedToCart);
    return ok;
  }

  async addToQuote(opts: {
    productId?: number;
    packId?: number;
    choiceIds?: number[];
    qty?: number;
  }): Promise<boolean> {
    const body =
      opts.packId !== undefined
        ? { pack_id: opts.packId, qty: opts.qty ?? 1 }
        : { product_id: opts.productId, choice_ids: opts.choiceIds ?? [], qty: opts.qty ?? 1 };
    const ok = await this.enqueue(() => this.api.add('quote', body));
    if (ok) this.toast.show(BASKET_MESSAGES.addedToQuote);
    return ok;
  }

  /** Changes a line's quantity. Quantities below 1 remove the line (the demo's "−" at 1). */
  setQty(kind: BasketKind, itemId: number, qty: number): Promise<boolean> {
    if (qty < 1) {
      return this.remove(kind, itemId);
    }
    const cfg = this.shop.config();
    return this.enqueue(() => this.api.setQty(kind, itemId, qty), {
      optimistic: cfg ? (s) => ({ ...s, [kind]: withQty(s[kind], itemId, qty, cfg) }) : undefined,
    });
  }

  remove(kind: BasketKind, itemId: number): Promise<boolean> {
    const cfg = this.shop.config();
    return this.enqueue(() => this.api.remove(kind, itemId), {
      optimistic: cfg ? (s) => ({ ...s, [kind]: withoutLine(s[kind], itemId, cfg) }) : undefined,
    });
  }

  /** Optimistic favorite on/off. Toasts are FavoritesStore's job. */
  setFavorite(productId: number, on: boolean): Promise<boolean> {
    return this.enqueue(
      () => (on ? this.api.addFavorite(productId) : this.api.removeFavorite(productId)),
      { favorite: [productId, on] },
    );
  }

  private enqueue(
    request: () => Observable<BasketsState>,
    opts: {
      optimistic?: (s: BasketsState) => BasketsState;
      favorite?: [number, boolean];
      silent?: boolean;
    } = {},
  ): Promise<boolean> {
    const seq = ++this.latest;

    if (opts.optimistic) {
      this.current.update(opts.optimistic);
    }
    if (opts.favorite) {
      const [id, on] = opts.favorite;
      this.overlay.update((m) => new Map(m).set(id, on));
    }

    const run = async (): Promise<boolean> => {
      try {
        const next = await firstValueFrom(request());
        this.confirmed = next;
        if (seq === this.latest) {
          this.current.set(next);
          this.overlay.set(new Map());
        }
        return true;
      } catch (e) {
        if (!opts.silent) this.fail(e);
        if (seq === this.latest) {
          this.current.set(this.confirmed);
          this.overlay.set(new Map());
        }
        return false;
      }
    };

    const result = this.queue.then(run);
    this.queue = result;
    return result;
  }

  /** 422 and 429 carry a message written for the visitor; everything else gets the generic text. */
  private fail(e: unknown): void {
    const err: ApiError = toApiError(e);
    const own = err.status === 422 || err.status === 429;
    this.toast.show(own ? err.message : BASKET_MESSAGES.genericError);
  }
}
