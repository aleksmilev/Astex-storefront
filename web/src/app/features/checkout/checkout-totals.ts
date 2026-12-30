import { ShopConfig, mulDiv, shippingCents } from '../../core/pricing/pricing';
import { BasketLine } from '../../data/baskets.api';
import { DeliveryMethod } from '../../core/api/checkout-api.service';

export interface CheckoutTotals {
  /** Σ line prices including VAT (what the summary shows as «Стоки с ДДС»). */
  goodsIncVat: number;
  shippingExVat: number;
  shippingIncVat: number;
  /** round((Σ line ex VAT + shipping ex VAT) × VAT rate): the server computes it the same way. */
  total: number;
}

/** A line the order can contain: available and priced. */
export function isOrderable(line: BasketLine): boolean {
  return line.available && line.pricing !== null;
}

/** A line that stops the order (the server refuses it, rule 16): unavailable, on request, or with changed options. */
export function blocksOrder(line: BasketLine): boolean {
  return !line.available || line.options_changed;
}

/** Mirror of `OrderPlacer` totals (rules 11 and 17), for the live summary only. */
export function checkoutTotals(
  lines: readonly BasketLine[],
  method: DeliveryMethod,
  cfg: Pick<ShopConfig, 'shipping' | 'vat_rate_bp'>,
): CheckoutTotals {
  const orderable = lines.filter(isOrderable);
  const exVat = orderable.reduce((sum, l) => sum + (l.pricing?.line.ex_vat ?? 0), 0);
  const goodsIncVat = orderable.reduce((sum, l) => sum + (l.pricing?.line.inc_vat ?? 0), 0);
  const shipping = shippingCents(method, orderable.length > 0, cfg.shipping);
  const total = exVat + shipping + mulDiv(exVat + shipping, cfg.vat_rate_bp, 10000);

  return {
    goodsIncVat,
    shippingExVat: shipping,
    shippingIncVat: shipping + mulDiv(shipping, cfg.vat_rate_bp, 10000),
    total,
  };
}
