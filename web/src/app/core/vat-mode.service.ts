import { DOCUMENT } from '@angular/common';
import { Injectable, REQUEST, inject, signal } from '@angular/core';
import { isBrowser } from './platform';

export const VAT_COOKIE = 'astex_vat';

export interface VatPrice {
  ex_vat: number;
  inc_vat: number;
}

/** True when a `Cookie` header / `document.cookie` string has `astex_vat=1`. */
export function readVatCookie(cookies: string | null | undefined): boolean {
  return (cookies ?? '').split(';').some((c) => c.trim() === `${VAT_COOKIE}=1`);
}

/**
 * The "Цени: без ДДС / с ДДС" preference. Default is excluding VAT. It lives in a cookie so the server
 * renders the visitor's choice (the cookie is read from the SSR request) and hydration matches.
 */
@Injectable({ providedIn: 'root' })
export class VatModeService {
  private readonly document = inject(DOCUMENT);
  private readonly browser = isBrowser();

  readonly incVat = signal<boolean>(
    readVatCookie(
      this.browser
        ? this.document.cookie
        : inject(REQUEST, { optional: true })?.headers.get('cookie'),
    ),
  );

  toggle(value: boolean): void {
    this.incVat.set(value);
    if (this.browser) {
      const secure = this.document.location?.protocol === 'https:' ? '; Secure' : '';
      this.document.cookie = `${VAT_COOKIE}=${value ? 1 : 0}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
    }
  }

  /** The amount to show in the current mode. */
  display(price: VatPrice): number {
    return this.incVat() ? price.inc_vat : price.ex_vat;
  }

  /** The amount of the opposite mode (the "с ДДС: X" / "без ДДС: X" line). */
  alt(price: VatPrice): number {
    return this.incVat() ? price.ex_vat : price.inc_vat;
  }
}
