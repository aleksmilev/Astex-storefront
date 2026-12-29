import { ShopConfig, incVat, line, mulDiv } from '../core/pricing/pricing';
import { Basket, BasketLine, BasketTotals, Money } from './baskets.api';

/**
 * Local re-pricing for optimistic updates. It mirrors BasketPricer on the server (display only; the server
 * response replaces the result): line = round(unit_base × tier) × qty, totals count available lines only,
 * VAT is rounded once on the subtotal.
 */

function money(ex: number, rateBp: number): Money {
  return { ex_vat: ex, inc_vat: incVat(ex, rateBp) };
}

function priceLine(l: BasketLine, qty: number, cfg: ShopConfig): BasketLine {
  if (!l.pricing) {
    return { ...l, qty };
  }
  const p = line(l.pricing.unit_base.ex_vat, qty, cfg.quantity_tiers);
  return {
    ...l,
    qty,
    pricing: {
      unit_base: l.pricing.unit_base,
      tier_factor_bp: 10000 - p.tierBp,
      unit: money(p.unit, cfg.vat_rate_bp),
      line: money(p.line, cfg.vat_rate_bp),
    },
  };
}

export function totalsOf(items: readonly BasketLine[], cfg: ShopConfig): BasketTotals {
  let count = 0;
  let subtotal = 0;
  for (const l of items) {
    if (!l.available) continue;
    count += l.qty;
    if (l.pricing) subtotal += l.pricing.line.ex_vat;
  }
  const vat = mulDiv(subtotal, cfg.vat_rate_bp, 10000);
  return {
    count,
    subtotal: { ex_vat: subtotal },
    vat: { ex_vat: vat },
    total: { inc_vat: subtotal + vat },
  };
}

export function withQty(basket: Basket, itemId: number, qty: number, cfg: ShopConfig): Basket {
  const items = basket.items.map((l) => (l.id === itemId ? priceLine(l, qty, cfg) : l));
  return { ...basket, items, totals: totalsOf(items, cfg) };
}

export function withoutLine(basket: Basket, itemId: number, cfg: ShopConfig): Basket {
  const items = basket.items.filter((l) => l.id !== itemId);
  return { ...basket, items, totals: totalsOf(items, cfg) };
}
