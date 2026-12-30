import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api/api.service';

/** One row of `GET /api/me/orders` (api: MeOrderListResource). `total` is the order total in integer cents. */
export interface MyOrderListItem {
  number: string;
  created_at: string;
  items_qty: number;
  total: { ex_vat: number; inc_vat: number };
  status: string;
  status_label: string;
}

export interface MyOrdersPage {
  data: MyOrderListItem[];
  meta: { total: number; page: number; per_page: number; last_page: number };
}

export interface MyOrderOption {
  label: string;
  choice: string;
  extra_cents: number;
}

export interface MyOrderItem {
  name: string;
  sku: string;
  options: MyOrderOption[];
  qty: number;
  unit: { ex_vat: number; inc_vat: number };
  line: { ex_vat: number; inc_vat: number };
  image: string | null;
  /** The product page slug while the product is still on sale, else null (no link). */
  slug: string | null;
}

/** `GET /api/me/orders/{number}` (api: MeOrderResource). Never carries internal notes or the proforma number. */
export interface MyOrder {
  number: string;
  created_at: string;
  status: string;
  status_label: string;
  items: MyOrderItem[];
  totals: {
    subtotal: { ex_vat: number; inc_vat: number };
    shipping: { ex_vat: number; inc_vat: number };
    vat: { ex_vat: number };
    total: { inc_vat: number };
  };
  delivery: { method: string; method_label: string; city: string; address: string | null };
  customer: {
    name: string;
    email: string;
    phone: string;
    company: string | null;
    eik: string | null;
  };
  notes: string | null;
  /** Status changes only, oldest first. */
  history: { at: string; label: string }[];
  shipment_ref: string | null;
  is_paid: boolean;
  payment_label: string;
}

/** The signed-in customer's orders. Browser only (the profile pages are client-rendered). */
@Injectable({ providedIn: 'root' })
export class MyOrdersApi {
  private readonly api = inject(ApiService);

  list(page = 1, perPage?: number): Promise<MyOrdersPage> {
    return firstValueFrom(
      this.api.get<MyOrdersPage>('/api/me/orders', {
        page,
        ...(perPage ? { per_page: perPage } : {}),
      }),
    );
  }

  async get(number: string): Promise<MyOrder> {
    const res = await firstValueFrom(
      this.api.get<{ data: MyOrder }>(`/api/me/orders/${encodeURIComponent(number)}`),
    );
    return res.data;
  }
}
