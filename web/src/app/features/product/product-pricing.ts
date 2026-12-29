import { QuantityTier, incVat, tierBp, tierTable, unitCents } from '../../core/pricing/pricing';

export interface ProductPricingInput {
  /** Selling price ex-VAT (after an active promotion). */
  sellingEx: number;
  /** Regular price ex-VAT while a promotion is active, otherwise null. */
  regularEx: number | null;
  /** Σ ex-VAT surcharge of the chosen options. */
  extrasEx: number;
  qty: number;
  tiers: readonly QuantityTier[];
  vatRateBp: number;
}

export interface ProductTierRow {
  label: string;
  minQty: number;
  unitEx: number;
  unitInc: number;
  /** The row of the tier the current quantity falls in. */
  current: boolean;
}

export interface ProductPricing {
  unitBaseEx: number;
  unitEx: number;
  unitInc: number;
  /** Struck-out regular unit price (same extras and tier); only with an active promotion. */
  oldUnitEx?: number;
  oldUnitInc?: number;
  totalEx: number;
  totalInc: number;
  tierRows: ProductTierRow[];
}

/**
 * The buy box numbers (general plan §5, integer cents). Display only: the server re-prices on add-to-cart.
 * `unit = round(base × tier factor)`, the VAT variant is `round(unit × 1.2)` and the total VAT is taken from the
 * ex-VAT total, like the demo.
 */
export function productPricing(input: ProductPricingInput): ProductPricing {
  const { sellingEx, regularEx, extrasEx, qty, tiers, vatRateBp } = input;
  const unitBaseEx = sellingEx + extrasEx;
  const unitEx = unitCents(unitBaseEx, qty, tiers);
  const totalEx = unitEx * qty;
  const currentBp = tierBp(qty, tiers);

  const result: ProductPricing = {
    unitBaseEx,
    unitEx,
    unitInc: incVat(unitEx, vatRateBp),
    totalEx,
    totalInc: incVat(totalEx, vatRateBp),
    tierRows: tierTable(unitBaseEx, tiers).map((row) => ({
      label: row.label,
      minQty: row.qty,
      unitEx: row.unit,
      unitInc: incVat(row.unit, vatRateBp),
      current: tierBp(row.qty, tiers) === currentBp,
    })),
  };
  if (regularEx !== null) {
    const oldEx = unitCents(regularEx + extrasEx, qty, tiers);
    result.oldUnitEx = oldEx;
    result.oldUnitInc = incVat(oldEx, vatRateBp);
  }
  return result;
}
