import { SHOP_CONFIG, ax1001Line } from '../../data/basket.testing';
import { BasketLine } from '../../data/baskets.api';
import { blocksOrder, checkoutTotals, isOrderable } from './checkout-totals';

const unavailable = (): BasketLine => ({
  ...ax1001Line(9, 1),
  available: false,
  unavailable_reason: 'Продуктът не е наличен.',
  pricing: null,
});

describe('checkoutTotals', () => {
  it('adds delivery before VAT: (68900 + 590) × 1.2 = 83388', () => {
    const line: BasketLine = {
      ...ax1001Line(1, 1),
      pricing: {
        unit_base: { ex_vat: 68900, inc_vat: 82680 },
        tier_factor_bp: 10000,
        unit: { ex_vat: 68900, inc_vat: 82680 },
        line: { ex_vat: 68900, inc_vat: 82680 },
      },
    };

    const t = checkoutTotals([line], 'delivery', SHOP_CONFIG);

    expect(t.goodsIncVat).toBe(82680);
    expect(t.shippingExVat).toBe(590);
    expect(t.shippingIncVat).toBe(708);
    expect(t.total).toBe(83388);
  });

  it('has no shipping for pickup', () => {
    const t = checkoutTotals([ax1001Line(1, 1)], 'pickup', SHOP_CONFIG);

    expect(t.shippingExVat).toBe(0);
    expect(t.total).toBe(Math.round(ax1001Line(1, 1).pricing!.line.ex_vat * 1.2));
  });

  it('ignores lines that cannot be ordered', () => {
    const t = checkoutTotals([unavailable()], 'delivery', SHOP_CONFIG);

    expect(t).toEqual({ goodsIncVat: 0, shippingExVat: 0, shippingIncVat: 0, total: 0 });
  });

  it('flags lines that block an order', () => {
    expect(isOrderable(ax1001Line(1, 1))).toBe(true);
    expect(blocksOrder(ax1001Line(1, 1))).toBe(false);
    expect(blocksOrder(unavailable())).toBe(true);
    expect(blocksOrder({ ...ax1001Line(1, 1), options_changed: true })).toBe(true);
  });
});
