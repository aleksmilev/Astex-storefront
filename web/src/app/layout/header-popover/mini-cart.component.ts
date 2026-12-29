import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { moneyCents } from '../../core/format/money';
import { VatModeService } from '../../core/vat-mode.service';
import { BasketStore } from '../../data/basket.store';
import { BasketItemRowComponent } from '../../shared/basket/basket-item-row.component';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { QuickEmptyComponent } from './quick-empty.component';

/** Popover body: the cart lines, the total in the VAT mode and the buttons to the cart and checkout. */
@Component({
  selector: 'astex-mini-cart',
  imports: [RouterLink, BasketItemRowComponent, ButtonComponent, QuickEmptyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (lines().length) {
      <div class="list">
        @for (line of lines(); track line.id) {
          <astex-basket-item-row [line]="line" kind="cart" [compact]="true" />
        }
      </div>
      <div class="footer">
        <div class="total">
          <div>
            <strong>Общо {{ label() }}</strong>
            <small>Доставка при потвърждение</small>
          </div>
          <strong class="price num">{{ total() }}</strong>
        </div>
        <div class="actions">
          <a astexBtn routerLink="/porachka" class="block">Продължи към поръчка</a>
          <a astexBtn="secondary" routerLink="/kolichka" class="block">Виж количката</a>
        </div>
      </div>
    } @else {
      <astex-quick-empty
        icon="cart"
        title="Количката е празна"
        text="Добавете необходимото оборудване от каталога."
      />
      <div class="footer">
        <a astexBtn routerLink="/katalog" class="block">Към каталога</a>
        <a class="text-link" routerLink="/kolichka">Към количката</a>
      </div>
    }
  `,
  styles: `
    .list {
      padding: 0 12px;
    }
    .footer {
      padding: 16px 18px 18px;
      background: #f8f9fc;
      border-top: 1px solid #e9e9f1;
    }
    .block {
      width: 100%;
      font-size: 14px;
    }
    .total {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 15px;
    }
    small {
      display: block;
      margin-top: 3px;
      font-size: 12px;
      color: var(--muted);
    }
    .price {
      font-family: var(--font-condensed);
      font-size: 26px;
      font-weight: 800;
      white-space: nowrap;
    }
    .actions {
      display: grid;
      gap: 9px;
    }
    .text-link {
      display: block;
      padding: 11px 0 0;
      font-size: 14px;
      font-weight: 700;
      text-align: center;
      text-decoration: none;
      color: var(--accent);
    }
    @media (max-width: 760px) {
      .list {
        padding: 0 16px;
      }
    }
  `,
})
export class MiniCartComponent {
  private readonly basket = inject(BasketStore);
  private readonly vat = inject(VatModeService);

  protected readonly lines = this.basket.cartLines;
  protected readonly label = computed(() => (this.vat.incVat() ? 'с ДДС' : 'без ДДС'));
  /** Ex-VAT mode: the subtotal; with-VAT mode: the total including VAT. */
  protected readonly total = computed(() => {
    const totals = this.basket.cart().totals;
    return moneyCents(this.vat.incVat() ? totals.total.inc_vat : totals.subtotal.ex_vat);
  });
}
