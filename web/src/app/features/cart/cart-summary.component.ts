import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { moneyCents } from '../../core/format/money';
import { BasketTotals } from '../../data/baskets.api';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { IconComponent } from '../../shared/ui/icon/icon.component';

/**
 * «Обобщение» (demo `.customer-summary`). The three amounts are fixed: goods and VAT excluding VAT, the total
 * including it, whatever the VAT switch says (only the rows of the table follow the switch). Shipping is not part
 * of the total; the delivery line says what it will cost (general plan §5.6, a deliberate change from the demo).
 * `canCheckout = false` (nothing orderable in the cart) turns «Продължи към поръчка» into a disabled-looking
 * link that does not navigate.
 */
@Component({
  selector: 'astex-cart-summary',
  imports: [RouterLink, ButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>Обобщение</h2>
    <div class="summary-line">
      <span>Стоки без ДДС</span><strong class="num">{{ subtotal() }}</strong>
    </div>
    <div class="summary-line">
      <span>ДДС (20%)</span><strong class="num">{{ vat() }}</strong>
    </div>
    <div class="summary-line">
      <span>Доставка</span><span class="muted">{{ delivery() }}</span>
    </div>
    <div class="summary-total">
      <span>Общо с ДДС</span><strong class="price num">{{ total() }}</strong>
    </div>
    @if (canCheckout()) {
      <a astexBtn routerLink="/porachka">Продължи към поръчка</a>
    } @else {
      <a
        astexBtn
        aria-disabled="true"
        tabindex="-1"
        class="disabled"
        (click)="$event.preventDefault()"
        >Продължи към поръчка</a
      >
      <p class="muted nothing">Няма продукти за поръчка.</p>
    }
    <a class="quick-text-link" routerLink="/katalog">Продължи пазаруването</a>
    <div class="summary-note">
      <astex-icon name="shield" [size]="20" />
      <span>Детайли за плащането и доставката при потвърждение.</span>
    </div>
  `,
  styles: `
    :host {
      position: sticky;
      top: 16px;
      display: block;
      min-width: 0;
      padding: 24px;
      background: #fff;
      border: 1px solid var(--line);
      border-top: 3px solid var(--accent);
      border-radius: var(--radius);
    }
    h2 {
      margin: 0 0 18px;
      font-size: 28px;
    }
    .summary-line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 11px 0;
      font-size: 14px;
      border-bottom: 1px solid #eceef2;
    }
    .summary-line .muted {
      text-align: right;
    }
    .muted {
      color: var(--muted);
    }
    .summary-total {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
      margin: 18px 0 20px;
      font-weight: 800;
    }
    .summary-total .price {
      font-family: var(--font-condensed);
      font-size: 30px;
      white-space: nowrap;
    }
    a[astexBtn] {
      display: flex;
      width: 100%;
    }
    a.disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .nothing {
      margin: 8px 0 0;
      font-size: 13px;
      text-align: center;
    }
    .quick-text-link {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      margin-top: 8px;
      font-size: 15px;
      font-weight: 700;
      color: var(--accent);
    }
    .summary-note {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      margin-top: 20px;
      padding: 12px;
      font-size: 13px;
      line-height: 1.45;
      color: var(--muted);
      background: #f3f5f8;
      border-radius: 6px;
    }
    .summary-note astex-icon {
      flex: none;
      color: var(--accent);
    }
    @media (max-width: 850px) {
      :host {
        position: static;
      }
    }
  `,
})
export class CartSummaryComponent {
  readonly totals = input.required<BasketTotals>();
  /** Delivery cost excluding VAT from `/api/shop-config`; null until the config has loaded. */
  readonly shippingCents = input<number | null>(null);
  readonly canCheckout = input(true);

  protected readonly subtotal = computed(() => moneyCents(this.totals().subtotal.ex_vat));
  protected readonly vat = computed(() => moneyCents(this.totals().vat.ex_vat));
  protected readonly total = computed(() => moneyCents(this.totals().total.inc_vat));
  protected readonly delivery = computed(() => {
    const cents = this.shippingCents();
    return cents === null
      ? 'изчислява се в поръчката'
      : `от ${moneyCents(cents)} без ДДС, изчислява се в поръчката`;
  });
}
