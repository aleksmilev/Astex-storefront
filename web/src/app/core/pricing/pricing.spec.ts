import cases from './pricing-cases.json';
import {
  Discount,
  discountStatus,
  incVat,
  line,
  productPrice,
  tierBp,
  tierTable,
  totals,
  unitCents,
} from './pricing';
import { moneyCents } from '../format/money';

// Same data as api/tests/Fixtures/pricing-cases.json (PHP asserts the same results).
const tiers = [
  { min_qty: 10, discount_bp: 500 },
  { min_qty: 5, discount_bp: 300 },
];
const RATE = 2000;
const asDiscount = (d: unknown) => d as Discount;

describe('pricing mirror', () => {
  it('incVat', () => {
    for (const [ex, inc] of cases.inc_vat) expect(incVat(ex, RATE)).toBe(inc);
  });

  it('discountStatus', () => {
    for (const c of cases.status)
      expect(discountStatus(asDiscount(c.discount), c.today)).toBe(c.expected);
  });

  it('productPrice', () => {
    for (const c of cases.product_price) {
      const p = productPrice(c.regular, asDiscount(c.discount), c.today, RATE);
      expect({
        status: p.status,
        savings: p.savings,
        selling: p.selling,
        inc: p.sellingIncVat,
        badge: p.badge,
      }).toEqual({
        status: c.status,
        savings: c.savings,
        selling: c.selling,
        inc: c.selling_inc_vat,
        badge: c.badge,
      });
    }
  });

  it('legacy promo prices are reproduced by 15 %', () => {
    const fifteen: Discount = {
      kind: 'percent',
      value: 1500,
      display: 'percent',
      starts_on: null,
      ends_on: null,
    };
    for (const c of cases.legacy_promo) {
      expect(productPrice(c.regular, fifteen, '2026-06-15', RATE).selling).toBe(c.selling);
    }
  });

  it('tiers and unit prices', () => {
    for (const [qty, bp] of cases.tier_bp) expect(tierBp(qty, tiers)).toBe(bp);
    for (const c of cases.unit_cents) expect(unitCents(c.base, c.qty, tiers)).toBe(c.unit);
    expect(line(68900, 5, tiers)).toEqual({
      unitBase: 68900,
      tierBp: 300,
      unit: 66833,
      qty: 5,
      line: 334165,
    });
  });

  it('tier table', () => {
    for (const c of cases.tier_table) {
      expect(tierTable(c.base, tiers).map((r) => ({ label: r.label, unit: r.unit }))).toEqual(
        c.rows,
      );
    }
  });

  it('totals', () => {
    for (const c of cases.totals) {
      const t = totals(
        c.lines.map((l) => line(l.base, l.qty, tiers)),
        c.shipping,
        RATE,
      );
      expect([t.subtotal, t.shipping, t.vat, t.total]).toEqual([
        c.subtotal,
        c.shipping,
        c.vat,
        c.total,
      ]);
    }
  });

  it('formats money like PHP', () => {
    for (const [cents, text] of cases.format as [number, string][])
      expect(moneyCents(cents)).toBe(text);
  });
});
