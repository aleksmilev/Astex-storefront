import { totalsOf, withQty, withoutLine } from './basket.math';
import { SHOP_CONFIG, ax1001Line, stateWith } from './basket.testing';

describe('basket math (client mirror)', () => {
  it('re-prices a line at the tier boundaries like the server', () => {
    const cart = stateWith([ax1001Line(1, 1)]).cart;

    const at = (qty: number) => withQty(cart, 1, qty, SHOP_CONFIG).items[0].pricing!;

    expect([at(4).unit.ex_vat, at(4).tier_factor_bp]).toEqual([75900, 10000]);
    expect([at(5).unit.ex_vat, at(5).tier_factor_bp]).toEqual([73623, 9700]);
    expect([at(9).unit.ex_vat, at(9).line.ex_vat]).toEqual([73623, 662607]);
    expect([at(10).unit.ex_vat, at(10).tier_factor_bp]).toEqual([72105, 9500]);
    expect(at(5).unit.inc_vat).toBe(88348);
  });

  it('counts only available lines and rounds VAT once on the subtotal', () => {
    const gone = { ...ax1001Line(2, 3), available: false, pricing: null };
    const totals = totalsOf([ax1001Line(1, 5), gone], SHOP_CONFIG);

    expect(totals.count).toBe(5);
    expect(totals.subtotal.ex_vat).toBe(368115);
    expect(totals.vat.ex_vat).toBe(73623);
    expect(totals.total.inc_vat).toBe(441738);
  });

  it('removes a line and recomputes', () => {
    const cart = stateWith([ax1001Line(1, 5), ax1001Line(2, 1)]).cart;

    const next = withoutLine(cart, 1, SHOP_CONFIG);

    expect(next.items.map((l) => l.id)).toEqual([2]);
    expect(next.totals.count).toBe(1);
  });
});
