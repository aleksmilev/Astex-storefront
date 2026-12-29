import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ShopConfig } from '../core/pricing/pricing';
import { Basket, BasketLine, BasketsState, Money } from './baskets.api';
import { EMPTY_BASKETS } from './basket.store';
import { totalsOf } from './basket.math';

/** Test helpers shared by the basket store specs. Not part of the app bundle (only spec files import it). */

export const SHOP_CONFIG: ShopConfig = {
  currency: 'EUR',
  vat_rate_bp: 2000,
  quantity_tiers: [
    { min_qty: 10, discount_bp: 500 },
    { min_qty: 5, discount_bp: 300 },
  ],
  shipping: { delivery_cents: 590, pickup_cents: 0 },
  business_timezone: 'Europe/Sofia',
  today: '2026-12-29',
};

export const HTTP_PROVIDERS = [provideHttpClient(), provideHttpClientTesting()];

const m = (ex: number): Money => ({ ex_vat: ex, inc_vat: Math.round(ex * 1.2) });

/** AX-1001 with 32 GB: unit base 759,00 €. Pricing is computed like the server does. */
export function ax1001Line(id: number, qty: number): BasketLine {
  const base = 75900;
  const factor = qty >= 10 ? 9500 : qty >= 5 ? 9700 : 10000;
  const unit = Math.round((base * factor) / 10000);
  return {
    id,
    type: 'product',
    product: {
      id: 1,
      sku: 'AX-1001',
      slug: 'lenovo-thinkpad-e16-gen-2-16-ax-1001',
      name: 'Lenovo ThinkPad E16 Gen 2 16"',
      brand: 'Lenovo',
      short_spec: 'Core Ultra 5 125U',
      in_stock: true,
      image: null,
    },
    pack: null,
    qty,
    choice_ids: [2, 3],
    options: [{ group: 'Памет (RAM)', choice: '32 GB', extra_cents: 7000 }],
    config: '32 GB / 512 GB SSD',
    options_changed: false,
    available: true,
    unavailable_reason: null,
    pricing: {
      unit_base: m(base),
      tier_factor_bp: factor,
      unit: m(unit),
      line: m(unit * qty),
    },
  };
}

export function stateWith(cartLines: BasketLine[], favoriteIds: number[] = []): BasketsState {
  const cart: Basket = {
    ...EMPTY_BASKETS.cart,
    items: cartLines,
    totals: totalsOf(cartLines, SHOP_CONFIG),
  };
  return {
    ...EMPTY_BASKETS,
    cart,
    favorites: {
      items: favoriteIds.map((id) => ({ id }) as never),
      count: favoriteIds.length,
    },
  };
}

/** Retries `fn` until it stops throwing (the store sends through a promise queue, so requests appear a tick later). */
export async function eventually<T>(fn: () => T, tries = 50): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return fn();
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  throw last;
}

/**
 * Answers the next matching request, and the CSRF cookie request that precedes the first write.
 * Returns the body that was sent.
 */
export async function respond(
  ctrl: HttpTestingController,
  method: string,
  url: string,
  body: object,
  init?: { status: number; statusText: string },
): Promise<{ body: unknown }> {
  return eventually(() => {
    ctrl.match('/sanctum/csrf-cookie').forEach((r) => r.flush(''));
    const found = ctrl.match((r) => r.method === method && r.url === url);
    if (found.length === 0) throw new Error(`no ${method} ${url} yet`);
    const sent = { body: found[0].request.body };
    found[0].flush(body, init);
    return sent;
  });
}
