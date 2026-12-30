import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { moneyCents } from '../../core/format/money';
import { BasketTotals } from '../../data/baskets.api';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { PanelComponent } from '../../shared/ui/panel/panel.component';

/**
 * «Вашата оферта»: the indicative totals of the priced lines (packs are not in them). Like the cart summary, the
 * three amounts are fixed: goods and VAT excluding VAT, the total including it, whatever the VAT switch says.
 */
@Component({
  selector: 'astex-quote-summary',
  imports: [RouterLink, PanelComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-panel>
      <h2>Вашата оферта</h2>
      <div class="line">
        <span>Стоки без ДДС</span><strong class="num">{{ subtotal() }}</strong>
      </div>
      <div class="line">
        <span>ДДС (20%)</span><strong class="num">{{ vat() }}</strong>
      </div>
      <div class="line">
        <strong>Общо с ДДС</strong><strong class="price num">{{ total() }}</strong>
      </div>
      <p class="muted">Окончателните цени се потвърждават с индивидуална оферта.</p>
      <a astexBtn="secondary" routerLink="/katalog">Продължи пазаруването</a>
    </astex-panel>
  `,
  styles: `
    :host {
      display: block;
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
    .price {
      font-family: var(--font-condensed);
      font-size: 26px;
      white-space: nowrap;
    }
    .muted {
      margin: 14px 0;
      font-size: 14px;
      color: var(--muted);
    }
    a[astexBtn] {
      display: flex;
      width: 100%;
    }
    @media (max-width: 760px) {
      .line {
        padding: 10px 0;
      }
    }
  `,
})
export class QuoteSummaryComponent {
  readonly totals = input.required<BasketTotals>();

  protected readonly subtotal = computed(() => moneyCents(this.totals().subtotal.ex_vat));
  protected readonly vat = computed(() => moneyCents(this.totals().vat.ex_vat));
  protected readonly total = computed(() => moneyCents(this.totals().total.inc_vat));
}
