/**
 * Client mirror of the server pricing rules (api: App\Services\Pricing\PriceCalculator).
 * Display only. The server re-prices every write.
 *
 * Integer cents everywhere. Rounding is half away from zero, equal to PHP and to Math.round for the
 * non-negative values used here. Test cases are shared with PHP: pricing-cases.json must stay identical to
 * api/tests/Fixtures/pricing-cases.json.
 */

export interface QuantityTier {
  min_qty: number;
  discount_bp: number;
}

export interface ShopConfig {
  currency: string;
  vat_rate_bp: number;
  quantity_tiers: QuantityTier[];
  shipping: { delivery_cents: number; pickup_cents: number };
  business_timezone: string;
  /** Sofia date (YYYY-MM-DD) from the server; the client clock never decides discount status. */
  today: string;
}

export interface Discount {
  kind: 'percent' | 'amount' | null;
  value: number;
  display: 'percent' | 'amount';
  starts_on: string | null;
  ends_on: string | null;
}

export type DiscountStatus = 'none' | 'scheduled' | 'active' | 'expired';

export interface ProductPrice {
  regular: number;
  status: DiscountStatus;
  savings: number;
  selling: number;
  sellingIncVat: number;
  badge: string;
}

export interface LinePrice {
  unitBase: number;
  tierBp: number;
  unit: number;
  qty: number;
  line: number;
}

export interface Totals {
  subtotal: number;
  shipping: number;
  vat: number;
  total: number;
  vatRateBp: number;
}

export interface TierRow {
  label: string;
  qty: number;
  unit: number;
}

/** round(x * num / den), halves away from zero, integer math. */
export function mulDiv(x: number, num: number, den: number): number {
  const product = x * num;
  const half = Math.floor(den / 2);
  return product >= 0 ? Math.floor((product + half) / den) : -Math.floor((-product + half) / den);
}

export function incVat(exCents: number, rateBp: number): number {
  return mulDiv(exCents, 10000 + rateBp, 10000);
}

/** Promotion status for a Sofia business date, both ends inclusive. */
export function discountStatus(d: Discount, today: string): DiscountStatus {
  if (!d.kind || d.value <= 0) return 'none';
  if (d.starts_on && today < d.starts_on) return 'scheduled';
  if (d.ends_on && today > d.ends_on) return 'expired';
  return 'active';
}

export function productPrice(
  regular: number,
  d: Discount,
  today: string,
  rateBp: number,
): ProductPrice {
  const status = discountStatus(d, today);
  let savings = 0;
  if (status === 'active') {
    savings =
      d.kind === 'amount'
        ? Math.min(regular, d.value)
        : mulDiv(regular, Math.min(10000, d.value), 10000);
  }
  const selling = regular - savings;
  let badge = '';
  if (savings > 0) {
    // U+2212 minus sign, like the demo.
    badge =
      d.display === 'amount'
        ? '−' + formatEuro(savings)
        : '−' + mulDiv(savings, 100, Math.max(regular, 1)) + '%';
  }
  return { regular, status, savings, selling, sellingIncVat: incVat(selling, rateBp), badge };
}

/** Tiers sorted with the highest quantity first. */
function sortedTiers(tiers: readonly QuantityTier[]): QuantityTier[] {
  return [...tiers].sort((a, b) => b.min_qty - a.min_qty);
}

export function tierBp(qty: number, tiers: readonly QuantityTier[]): number {
  return sortedTiers(tiers).find((t) => qty >= t.min_qty)?.discount_bp ?? 0;
}

export function unitCents(base: number, qty: number, tiers: readonly QuantityTier[]): number {
  return mulDiv(base, 10000 - tierBp(qty, tiers), 10000);
}

export function line(base: number, qty: number, tiers: readonly QuantityTier[]): LinePrice {
  const unit = unitCents(base, qty, tiers);
  return { unitBase: base, tierBp: tierBp(qty, tiers), unit, qty, line: unit * qty };
}

export function percentLabel(bp: number): string {
  if (bp <= 0) return '';
  return '−' + (bp % 100 === 0 ? String(bp / 100) : String(bp / 100).replace('.', ',')) + '%';
}

/** The "Цена за количество" rows of the product page. */
export function tierTable(base: number, tiers: readonly QuantityTier[]): TierRow[] {
  const asc = sortedTiers(tiers).reverse();
  const rows: TierRow[] = [];
  const firstMin = asc[0]?.min_qty;
  rows.push({
    label:
      firstMin === undefined
        ? '1 бр. или повече'
        : firstMin - 1 <= 1
          ? '1 бр.'
          : `1 – ${firstMin - 1} бр.`,
    qty: 1,
    unit: unitCents(base, 1, tiers),
  });
  asc.forEach((t, i) => {
    const next = asc[i + 1]?.min_qty;
    const range =
      next === undefined
        ? `${t.min_qty} и повече бр.`
        : next - 1 === t.min_qty
          ? `${t.min_qty} бр.`
          : `${t.min_qty} – ${next - 1} бр.`;
    rows.push({
      label: `${range} (${percentLabel(t.discount_bp)})`,
      qty: t.min_qty,
      unit: unitCents(base, t.min_qty, tiers),
    });
  });
  return rows;
}

export function totals(lines: readonly LinePrice[], shippingCents: number, rateBp: number): Totals {
  const subtotal = lines.reduce((sum, l) => sum + l.line, 0);
  const vat = mulDiv(subtotal + shippingCents, rateBp, 10000);
  return {
    subtotal,
    shipping: shippingCents,
    vat,
    total: subtotal + shippingCents + vat,
    vatRateBp: rateBp,
  };
}

export function shippingCents(
  method: 'delivery' | 'pickup',
  hasItems: boolean,
  cfg: ShopConfig['shipping'],
): number {
  return hasItems ? (method === 'delivery' ? cfg.delivery_cents : cfg.pickup_cents) : 0;
}

// Local copy of the money formatter so this file has no imports (it mirrors the server file 1:1).
function formatEuro(cents: number): string {
  const abs = Math.abs(cents);
  return `${Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')},${(abs % 100).toString().padStart(2, '0')} €`;
}
