import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../core/api/api.service';

/** Both VAT variants of an amount in integer cents. Totals carry only the variant that is meaningful. */
export interface Money {
  ex_vat: number;
  inc_vat: number;
}

export interface CardPrice {
  selling: Money;
  regular: Money | null;
  promo: boolean;
  badge: string | null;
}

export interface CardImage {
  alt: string;
  thumb: string;
  card: string;
  full: string;
  width: number | null;
  height: number | null;
}

/** The product Card of `GET /api/products` (api: ProductCardResource). */
export interface Card {
  id: number;
  sku: string;
  slug: string;
  name: string;
  brand: { name: string; slug: string } | null;
  category: { name: string; slug: string };
  short_spec: string;
  in_stock: boolean;
  price: CardPrice;
  has_options: boolean;
  image: CardImage | null;
}

export interface LineProduct {
  id: number;
  sku: string;
  /** null = the product is no longer visible: show no link. */
  slug: string | null;
  name: string;
  brand: string | null;
  short_spec: string | null;
  in_stock: boolean;
  image: { thumb: string; alt: string } | null;
}

export interface LineOption {
  group: string;
  choice: string;
  extra_cents: number;
}

export interface LinePricing {
  unit_base: Money;
  tier_factor_bp: number;
  unit: Money;
  line: Money;
}

export interface BasketLine {
  id: number;
  type: 'product' | 'pack';
  product: LineProduct | null;
  pack: { id: number; title: string; seats: string } | null;
  qty: number;
  choice_ids: number[];
  options: LineOption[];
  config: string;
  options_changed: boolean;
  available: boolean;
  unavailable_reason: string | null;
  pricing: LinePricing | null;
}

export interface BasketTotals {
  /** Σ qty of the available lines. */
  count: number;
  subtotal: { ex_vat: number };
  vat: { ex_vat: number };
  total: { inc_vat: number };
}

export interface Basket {
  kind: 'cart' | 'quote';
  items: BasketLine[];
  totals: BasketTotals;
}

export interface FavoritesState {
  items: Card[];
  count: number;
}

export interface BasketsState {
  cart: Basket;
  quote: Basket;
  favorites: FavoritesState;
}

export type BasketKind = 'cart' | 'quote';

export interface AddItemBody {
  product_id?: number;
  pack_id?: number;
  choice_ids?: number[];
  qty?: number;
}

/** Typed calls to the basket endpoints. Every write returns the full state. */
@Injectable({ providedIn: 'root' })
export class BasketsApi {
  private readonly api = inject(ApiService);

  load(): Observable<BasketsState> {
    return this.api.get<BasketsState>('/api/baskets');
  }

  add(kind: BasketKind, body: AddItemBody): Observable<BasketsState> {
    return this.api.post<BasketsState>(`/api/${kind}/items`, body);
  }

  setQty(kind: BasketKind, itemId: number, qty: number): Observable<BasketsState> {
    return this.api.patch<BasketsState>(`/api/${kind}/items/${itemId}`, { qty });
  }

  remove(kind: BasketKind, itemId: number): Observable<BasketsState> {
    return this.api.delete<BasketsState>(`/api/${kind}/items/${itemId}`);
  }

  addFavorite(productId: number): Observable<BasketsState> {
    return this.api.post<BasketsState>(`/api/favorites/${productId}`);
  }

  removeFavorite(productId: number): Observable<BasketsState> {
    return this.api.delete<BasketsState>(`/api/favorites/${productId}`);
  }
}
