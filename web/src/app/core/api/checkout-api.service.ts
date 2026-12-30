import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';

export type DeliveryMethod = 'delivery' | 'pickup';

/** The checkout form as `POST /api/checkout` takes it. Optional fields are empty strings or null. */
export interface CheckoutBody {
  name: string;
  email: string;
  phone: string;
  city: string;
  address: string | null;
  delivery_method: DeliveryMethod;
  company: string | null;
  eik: string | null;
  notes: string | null;
  terms_accepted: boolean;
  /** The state of the header VAT switch, stored for reference. */
  vat_shown: boolean;
}

/** What the server answers for a fresh order (api: OrderConfirmationResource). */
export interface OrderConfirmation {
  number: string;
  status: string;
  status_label: string;
  created_at: string;
  email: string;
  delivery_method: DeliveryMethod;
  totals: {
    subtotal: { ex_vat: number; inc_vat: number };
    shipping: { ex_vat: number; inc_vat: number };
    vat: { ex_vat: number };
    total: { inc_vat: number };
  };
  items_count: number;
  confirmation_token: string | null;
}

/** `POST /api/checkout` and the token-based confirmation lookup (general plan §7). Failures reject with `ApiError`. */
@Injectable({ providedIn: 'root' })
export class CheckoutApi {
  private readonly api = inject(ApiService);

  /** The same `idempotencyKey` on a retry returns the order that was already placed. */
  async place(body: CheckoutBody, idempotencyKey: string): Promise<OrderConfirmation> {
    const res = await firstValueFrom(
      this.api.post<{ data: OrderConfirmation }>('/api/checkout', body, {
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    );
    return res.data;
  }

  async confirmation(token: string): Promise<OrderConfirmation> {
    const res = await firstValueFrom(
      this.api.get<{ data: OrderConfirmation }>(
        `/api/orders/confirmation/${encodeURIComponent(token)}`,
      ),
    );
    return res.data;
  }
}
