import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { BasketStore } from '../../data/basket.store';
import { FavoritesStore } from '../../data/favorites.store';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { money, vatLabel } from '../../core/format/money';
import { ShopConfigStore } from '../../core/pricing/shop-config.store';
import { VatModeService } from '../../core/vat-mode.service';
import { QtyStepperComponent } from '../../shared/ui/qty-stepper/qty-stepper.component';
import { productPricing } from './product-pricing';
import { ProductDetail } from './product.model';

/** `689,00 €` → `{ whole: '689', cents: ',00 €' }` for the large price with a smaller cents part. */
function splitMoney(cents: number): { whole: string; cents: string } {
  const text = money(cents);
  const at = text.lastIndexOf(',');
  return { whole: text.slice(0, at), cents: text.slice(at) };
}

/**
 * The buy box: stock line, unit price for the chosen options and quantity (in the visitor's VAT mode), old price
 * and badge for an active promotion, the price in the other mode, quantity, total and the "Цена за количество"
 * table. All numbers come from `productPricing()` (the client mirror; the server re-prices on add-to-cart).
 */
@Component({
  selector: 'astex-product-buy-box',
  imports: [QtyStepperComponent, ButtonComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="stock" [class.in-stock]="product().in_stock">
      {{ product().in_stock ? '● В наличност' : 'По заявка' }}
    </p>
    @if (pricing(); as p) {
      <div class="price-row">
        <span class="price num"
          >{{ main().whole }}<span class="cents">{{ main().cents }}</span></span
        >
        <span class="vat-label">{{ label() }}</span>
      </div>
      @if (oldText(); as old) {
        <p class="promo">
          <s>{{ old }}</s> <strong>{{ product().price.badge }}</strong>
        </p>
      }
      <p class="alt num">{{ altLabel() }}: {{ altText() }} за брой</p>
      <div class="line">
        <strong>Количество</strong>
        <astex-qty-stepper
          [value]="qty()"
          [min]="1"
          [max]="999"
          (quantityChange)="qty.set($event)"
        />
      </div>
      <div class="line total">
        <span>Общо {{ label() }}</span>
        <strong class="num">{{ totalText() }}</strong>
      </div>
    }
    <div class="actions">
      @if (product().in_stock) {
        <button astexBtn type="button" [disabled]="busy()" (click)="addToCart()">
          Добави в количката
        </button>
      } @else {
        <a astexBtn routerLink="." fragment="product-question" queryParamsHandling="preserve"
          >Попитай за наличност</a
        >
      }
      <button
        astexBtn="secondary"
        type="button"
        aria-label="Добави в запитване за оферта"
        title="Добави в запитване за оферта"
        [disabled]="busy()"
        (click)="addToQuote()"
      >
        Добави в запитване
      </button>
      <button
        astexBtn="secondary"
        type="button"
        [attr.aria-pressed]="favorite()"
        (click)="toggleFavorite()"
      >
        {{ favorite() ? '♥ В любими' : '♡ Добави в любими' }}
      </button>
    </div>
    @if (pricing(); as p) {
      <div class="tiers">
        <div class="tiers-head">Цена за количество</div>
        @for (row of p.tierRows; track row.minQty) {
          <div class="tier" [class.current]="row.current">
            <span>{{ row.label }}</span>
            <strong class="num">{{ tierText(row) }}</strong>
          </div>
        }
      </div>
    }
    <p class="note">Фактура за всяка поръчка, плащане по банков път.</p>
    <p class="note">Гаранция / срок: {{ product().warranty || 'Уточнява се' }}.</p>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-width: 0;
      padding: 20px;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: 6px;
    }
    p {
      margin: 0;
    }
    .actions {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin: 4px 0;
    }
    .actions [astexBtn] {
      width: 100%;
    }
    .note {
      font-size: 14px;
      color: var(--muted);
    }
    .stock {
      font-weight: 700;
      color: #5b6676;
    }
    .stock.in-stock {
      color: #0b7a4b;
    }
    .price-row {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 0 10px;
    }
    .price {
      font-family: var(--font-condensed);
      font-size: 46px;
      font-weight: 800;
      line-height: 1;
      color: var(--ink);
    }
    .cents {
      font-size: 24px;
    }
    .vat-label {
      font-size: 14px;
      font-weight: 700;
      color: var(--muted);
    }
    .promo,
    .alt {
      font-size: 14px;
      color: var(--muted);
    }
    .promo strong {
      color: var(--accent);
    }
    .line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 0;
    }
    .tiers {
      margin-top: 6px;
      overflow: hidden;
      font-size: 14px;
      border: 1px solid var(--line);
      border-radius: 6px;
    }
    .tiers-head {
      padding: 9px 12px;
      font-size: 12px;
      font-weight: 800;
      color: #414d5f;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      background: #f3f5f8;
    }
    .tier {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 9px 12px;
      background: #fff;
      border-top: 1px solid #eef1f5;
    }
    .tier.current {
      font-weight: 800;
      background: #eee9ff;
    }
  `,
})
export class ProductBuyBoxComponent {
  private readonly vat = inject(VatModeService);
  private readonly shop = inject(ShopConfigStore);

  readonly product = input.required<ProductDetail>();
  /** Chosen choice ids in group order (from the options). */
  readonly selectedChoiceIds = input<number[]>([]);

  private readonly basket = inject(BasketStore);
  private readonly favorites = inject(FavoritesStore);

  /** The product changed under the visitor (e.g. now on request): the page should re-fetch it. */
  readonly reload = output<void>();

  protected readonly busy = signal(false);
  protected readonly favorite = computed(() => this.favorites.isFavorite(this.product().id));

  readonly qty = linkedSignal<ProductDetail, number>({
    source: this.product,
    computation: () => 1,
  });

  /** Σ ex-VAT surcharge of the chosen choices. */
  private readonly extrasEx = computed(() => {
    const chosen = new Set(this.selectedChoiceIds());
    return this.product()
      .option_groups.flatMap((g) => g.choices)
      .filter((c) => chosen.has(c.id))
      .reduce((sum, c) => sum + c.extra.ex_vat, 0);
  });

  /** Null until the shop rules (tiers, VAT rate) have loaded. */
  protected readonly pricing = computed(() => {
    const cfg = this.shop.config();
    if (!cfg) {
      return null;
    }
    const { price } = this.product();
    return productPricing({
      sellingEx: price.selling.ex_vat,
      regularEx: price.promo && price.regular ? price.regular.ex_vat : null,
      extrasEx: this.extrasEx(),
      qty: this.qty(),
      tiers: cfg.quantity_tiers,
      vatRateBp: cfg.vat_rate_bp,
    });
  });

  protected readonly label = computed(() => vatLabel(this.vat.incVat()));
  protected readonly altLabel = computed(() => vatLabel(!this.vat.incVat()));

  protected readonly main = computed(() => {
    const p = this.pricing();
    return splitMoney(p ? (this.vat.incVat() ? p.unitInc : p.unitEx) : 0);
  });
  protected readonly altText = computed(() => {
    const p = this.pricing();
    return p ? money(this.vat.incVat() ? p.unitEx : p.unitInc) : '';
  });
  protected readonly oldText = computed(() => {
    const p = this.pricing();
    if (!p || p.oldUnitEx === undefined || p.oldUnitInc === undefined) {
      return null;
    }
    return money(this.vat.incVat() ? p.oldUnitInc : p.oldUnitEx);
  });
  protected readonly totalText = computed(() => {
    const p = this.pricing();
    return p ? money(this.vat.incVat() ? p.totalInc : p.totalEx) : '';
  });

  protected tierText(row: { unitEx: number; unitInc: number }): string {
    return money(this.vat.incVat() ? row.unitInc : row.unitEx);
  }

  protected async addToCart(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    // The store shows the toast, including the server's message for an unavailable or on-request product.
    const ok = await this.basket.addToCart(this.product().id, this.selectedChoiceIds(), this.qty());
    this.busy.set(false);
    if (!ok) {
      this.reload.emit();
    }
  }

  protected async addToQuote(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    await this.basket.addToQuote({
      productId: this.product().id,
      choiceIds: this.selectedChoiceIds(),
      qty: this.qty(),
    });
    this.busy.set(false);
  }

  protected toggleFavorite(): void {
    void this.favorites.toggleFavorite(this.product().id);
  }
}
