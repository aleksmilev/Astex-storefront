import { QuantityTier } from '../../core/pricing/pricing';
import { productPricing } from './product-pricing';

const TIERS: QuantityTier[] = [
  { min_qty: 10, discount_bp: 500 },
  { min_qty: 5, discount_bp: 300 },
];
const base = { sellingEx: 68900, regularEx: null, extrasEx: 0, tiers: TIERS, vatRateBp: 2000 };

describe('productPricing', () => {
  it('prices AX-1001 at qty 1, 5 and 10', () => {
    const one = productPricing({ ...base, qty: 1 });
    expect([one.unitEx, one.unitInc, one.totalEx, one.totalInc]).toEqual([
      68900, 82680, 68900, 82680,
    ]);
    const five = productPricing({ ...base, qty: 5 });
    expect([five.unitEx, five.totalEx]).toEqual([66833, 334165]);
    expect(five.unitInc).toBe(80200);
    expect(productPricing({ ...base, qty: 10 }).unitEx).toBe(65455);
  });

  it('adds the option surcharges before the tier factor', () => {
    const p = productPricing({ ...base, extrasEx: 7000, qty: 5 });
    expect(p.unitBaseEx).toBe(75900);
    expect(p.unitEx).toBe(73623);
  });

  it('takes the total VAT from the ex-VAT total', () => {
    const p = productPricing({ ...base, qty: 5 });
    expect(p.totalInc).toBe(400998); // round(334165 × 1.2), not 5 × round(66833 × 1.2) = 401000
    expect(p.unitInc * 5).toBe(401000);
  });

  it('builds the tier labels and rows from the tiers', () => {
    const rows = productPricing({ ...base, qty: 1 }).tierRows;
    expect(rows.map((r) => r.label)).toEqual([
      '1 – 4 бр.',
      '5 – 9 бр. (−3%)',
      '10 и повече бр. (−5%)',
    ]);
    expect(rows.map((r) => r.unitEx)).toEqual([68900, 66833, 65455]);
    expect(rows.map((r) => r.unitInc)).toEqual([82680, 80200, 78546]);
  });

  it('marks the row of the current tier', () => {
    const current = (qty: number) =>
      productPricing({ ...base, qty }).tierRows.map((r) => r.current);
    expect(current(1)).toEqual([true, false, false]);
    expect(current(4)).toEqual([true, false, false]);
    expect(current(5)).toEqual([false, true, false]);
    expect(current(9)).toEqual([false, true, false]);
    expect(current(10)).toEqual([false, false, true]);
    expect(current(999)).toEqual([false, false, true]);
  });

  it('computes the old price from regular + extras with the same tier', () => {
    // AX-1009: regular 139,00, selling 118,15 (−15%)
    const p = productPricing({ ...base, sellingEx: 11815, regularEx: 13900, qty: 5 });
    expect(p.unitEx).toBe(11461); // round(11815 × 0.97)
    expect(p.oldUnitEx).toBe(13483); // round(13900 × 0.97)
    expect(p.oldUnitInc).toBe(16180);
    const withExtra = productPricing({
      ...base,
      sellingEx: 11815,
      regularEx: 13900,
      extrasEx: 1000,
      qty: 1,
    });
    expect(withExtra.oldUnitEx).toBe(14900);
  });

  it('has no old price without a promotion', () => {
    expect(productPricing({ ...base, qty: 1 }).oldUnitEx).toBeUndefined();
  });

  it('rounds half up', () => {
    // 1005 × 0.97 = 974.85 → 975; 333 × 0.95 = 316.35 → 316; 50 × 0.97 = 48.5 → 49
    expect(productPricing({ ...base, sellingEx: 1005, qty: 5 }).unitEx).toBe(975);
    expect(productPricing({ ...base, sellingEx: 333, qty: 10 }).unitEx).toBe(316);
    expect(productPricing({ ...base, sellingEx: 50, qty: 5 }).unitEx).toBe(49);
  });
});
