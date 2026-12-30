import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DeliveryMethod } from '../../core/api/checkout-api.service';
import { moneyCents } from '../../core/format/money';
import { ShopConfig } from '../../core/pricing/pricing';
import { BasketLine } from '../../data/baskets.api';
import { BasketItemRowComponent } from '../../shared/basket/basket-item-row.component';
import { CheckoutTotals, checkoutTotals } from './checkout-totals';

/**
 * The checkout aside «Обобщение» (demo `aside.panel`, rule 11): the cart rows with their − + × controls, always with
 * VAT, then goods, delivery and the total with VAT. The delivery line follows the chosen method and the shipping
 * amounts come from `/api/shop-config`; until it has loaded the delivery and total rows are left out.
 */
@Component({
  selector: 'astex-checkout-summary',
  imports: [RouterLink, BasketItemRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>Обобщение</h2>
    @for (line of lines(); track line.id) {
      <astex-basket-item-row [line]="line" kind="cart" [forceVat]="true" [checkout]="true" />
    }
    @if (totals(); as t) {
      <div class="line">
        <span>Стоки с ДДС</span><strong class="num">{{ money(t.goodsIncVat) }}</strong>
      </div>
      <div class="line">
        <span>Доставка</span>
        <span class="num delivery">{{ delivery(t) }}</span>
      </div>
      <div class="line total">
        <strong>Общо с ДДС</strong><strong class="num">{{ money(t.total) }}</strong>
      </div>
    }
    <ng-content />
    <a class="edit" routerLink="/kolichka">Редактирай количката</a>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
      padding: 24px;
      background: #fff;
      border: 1px solid var(--line);
      border-top: 3px solid var(--accent);
      border-radius: var(--radius);
    }
    h2 {
      margin: 0 0 8px;
      font-size: 28px;
    }
    .line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 0;
      border-bottom: 1px solid var(--line);
    }
    .line.total {
      border-bottom: 0;
      font-size: 18px;
    }
    .delivery {
      text-align: right;
      color: var(--muted);
      font-size: 14px;
    }
    .edit {
      display: inline-block;
      margin-top: 8px;
      font-weight: 700;
      color: var(--accent);
    }
    @media (max-width: 760px) {
      :host {
        padding: 16px;
      }
    }
  `,
})
export class CheckoutSummaryComponent {
  readonly lines = input.required<readonly BasketLine[]>();
  readonly method = input.required<DeliveryMethod>();
  /** Null until `/api/shop-config` has answered. */
  readonly config = input.required<Pick<ShopConfig, 'shipping' | 'vat_rate_bp'> | null>();

  protected readonly money = moneyCents;

  protected readonly totals = computed<CheckoutTotals | null>(() => {
    const cfg = this.config();
    return cfg ? checkoutTotals(this.lines(), this.method(), cfg) : null;
  });

  protected delivery(t: CheckoutTotals): string {
    if (t.goodsIncVat === 0) return '—';
    return this.method() === 'pickup'
      ? 'Безплатно – вземане от офис'
      : `${moneyCents(t.shippingExVat)} без ДДС (${moneyCents(t.shippingIncVat)} с ДДС)`;
  }
}
