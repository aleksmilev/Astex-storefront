import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { moneyCents, vatLabel } from '../../core/format/money';
import { VatModeService } from '../../core/vat-mode.service';
import { BasketStore } from '../../data/basket.store';
import { BasketLine } from '../../data/baskets.api';

const MAX_QTY = 999;
const NOT_AVAILABLE = 'Продуктът не е наличен.';
const ON_REQUEST_NOTE =
  'Продуктът е по заявка и не може да бъде поръчан. Премахнете го или го добавете в запитване за оферта.';

/**
 * One cart table row (demo `cartRows`), in one of three shapes:
 * - normal: thumbnail, brand, name, config or short spec, real availability, unit price, qty, line total;
 * - went on request since it was added: the same, badge «По заявка» and a note (the server excludes it from the totals);
 * - not available (archived, deleted): name and «Продуктът не е наличен.» only, with the remove button.
 * Quantity changes go to the store; while one is pending the buttons are disabled and the row is `aria-busy`.
 * Afterwards focus returns to the pressed button (to «+» if «−» just became disabled).
 */
@Component({
  selector: 'astex-cart-row',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'customer-cart-row', '[attr.aria-busy]': 'pending() ? "true" : null' },
  template: `
    <div class="customer-cart-product" [class.plain]="!priced()">
      @if (priced()) {
        @if (path(); as link) {
          <a class="customer-cart-thumb" [routerLink]="link" tabindex="-1" aria-hidden="true">
            @if (image(); as img) {
              <img [src]="img.thumb" [alt]="''" loading="lazy" />
            }
          </a>
        } @else {
          <span class="customer-cart-thumb">
            @if (image(); as img) {
              <img [src]="img.thumb" [alt]="''" loading="lazy" />
            }
          </span>
        }
      }
      <div>
        @if (line().product?.brand; as brand) {
          <span class="product-brand">{{ brand }}</span>
        }
        @if (path(); as link) {
          <a class="customer-product-name" [routerLink]="link">{{ name() }}</a>
        } @else {
          <span class="customer-product-name">{{ name() }}</span>
        }
        @if (priced()) {
          <p class="muted">{{ subtitle() }}</p>
          <span class="quick-stock" [class.available]="inStock()">{{
            inStock() ? 'В наличност' : 'По заявка'
          }}</span>
          @if (!inStock()) {
            <p class="muted note">{{ onRequestNote }}</p>
          }
        } @else {
          <p class="muted">{{ reason() }}</p>
        }
      </div>
    </div>
    @if (prices(); as p) {
      <div class="customer-cart-unit">
        <span class="customer-mobile-label">Ед. цена</span>
        <strong class="num">{{ p.unit }}</strong>
        <small>{{ p.label }}</small>
      </div>
      <div class="customer-cart-qty">
        <span class="customer-mobile-label">Количество</span>
        <div class="qty">
          <button
            #minus
            type="button"
            aria-label="Намали количеството"
            [disabled]="pending() || line().qty <= 1"
            (click)="step(-1, 'minus')"
          >
            −
          </button>
          <strong class="num">{{ line().qty }}</strong>
          <button
            #plus
            type="button"
            aria-label="Увеличи количеството"
            [disabled]="pending() || line().qty >= maxQty"
            (click)="step(1, 'plus')"
          >
            +
          </button>
        </div>
      </div>
    } @else {
      <div></div>
      <div></div>
    }
    <div class="customer-cart-price">
      @if (prices(); as p) {
        <span class="customer-mobile-label">Общо</span>
        <strong class="num">{{ p.line }}</strong>
      }
      <button
        #removeButton
        type="button"
        class="customer-remove"
        [attr.aria-label]="'Премахни ' + removeName()"
        (click)="remove.emit()"
      >
        Премахни
      </button>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: var(--cart-columns);
      gap: var(--cart-gap, 16px);
      align-items: center;
      padding: var(--cart-pad, 20px);
      border-bottom: 1px solid var(--line);
    }
    :host(:last-child) {
      border: 0;
    }
    .customer-cart-product {
      display: grid;
      grid-template-columns: 86px minmax(0, 1fr);
      align-items: center;
      gap: 14px;
    }
    .customer-cart-product.plain {
      grid-template-columns: minmax(0, 1fr);
    }
    .customer-cart-thumb {
      display: grid;
      place-items: center;
      height: 84px;
      overflow: hidden;
      border: 1px solid #edf0f4;
      border-radius: 7px;
    }
    .customer-cart-thumb img {
      width: 80px;
      height: 80px;
      object-fit: contain;
    }
    .product-brand {
      display: block;
      font-size: 13px;
      font-weight: 800;
      color: var(--muted);
    }
    .customer-product-name {
      display: block;
      font-size: 17px;
      font-weight: 800;
      line-height: 1.28;
      color: var(--ink);
    }
    a.customer-product-name:hover {
      color: var(--accent);
    }
    p {
      margin: 4px 0;
      font-size: 13px;
      overflow-wrap: anywhere;
    }
    .muted {
      color: var(--muted);
    }
    .quick-stock {
      display: inline-block;
      font-size: 12px;
      color: var(--warning);
    }
    .quick-stock.available {
      color: var(--success);
    }
    .note {
      margin-top: 6px;
    }
    .customer-cart-unit small {
      display: block;
      font-size: 12px;
      color: var(--muted);
    }
    .qty {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      gap: 8px;
    }
    .qty button {
      min-width: 30px;
      min-height: 44px;
      padding: 0;
      font-size: 16px;
      color: var(--text);
      background: #f3f5f8;
      border: 1px solid var(--line);
      border-radius: 4px;
      cursor: pointer;
    }
    .qty button:disabled {
      opacity: 0.45;
      cursor: default;
    }
    .customer-cart-price {
      text-align: right;
    }
    .customer-cart-price strong {
      white-space: nowrap;
    }
    .customer-remove {
      display: block;
      min-height: 44px;
      margin-left: auto;
      padding: 8px 0 0;
      font-size: 12px;
      color: var(--muted);
      text-decoration: underline;
      background: none;
      border: 0;
      cursor: pointer;
    }
    .customer-remove:hover {
      color: #9e2536;
    }
    .customer-mobile-label {
      display: none;
    }
    @media (max-width: 1100px) {
      .customer-cart-product {
        grid-template-columns: 64px minmax(0, 1fr);
        gap: 10px;
      }
      .customer-cart-product.plain {
        grid-template-columns: minmax(0, 1fr);
      }
      .customer-cart-thumb {
        height: 64px;
      }
      .customer-cart-thumb img {
        width: 60px;
        height: 60px;
      }
      .qty {
        gap: 4px;
      }
    }
    @media (max-width: 650px) {
      :host {
        grid-template-columns: 1fr 1fr 1fr;
        gap: 14px;
        padding: 16px;
      }
      .customer-cart-product {
        grid-column: 1 / -1;
        grid-template-columns: 70px minmax(0, 1fr);
      }
      .customer-cart-product.plain {
        grid-template-columns: minmax(0, 1fr);
      }
      .customer-cart-unit,
      .customer-cart-qty,
      .customer-cart-price {
        align-self: start;
      }
      .customer-mobile-label {
        display: block;
        margin-bottom: 6px;
        font-size: 12px;
        color: var(--muted);
      }
    }
    @media (max-width: 380px) {
      :host {
        gap: 8px;
      }
      .qty button {
        min-width: 26px;
      }
    }
  `,
})
export class CartRowComponent {
  private readonly basket = inject(BasketStore);
  private readonly vat = inject(VatModeService);
  private readonly injector = inject(Injector);

  readonly line = input.required<BasketLine>();
  /** The user pressed «Премахни». The table moves focus and calls the store. */
  readonly remove = output<void>();
  /** The server confirmed a new quantity (the table announces it to screen readers). */
  readonly quantityChanged = output<number>();

  protected readonly maxQty = MAX_QTY;
  protected readonly onRequestNote = ON_REQUEST_NOTE;
  protected readonly pending = signal(false);

  private readonly minus = viewChild<ElementRef<HTMLButtonElement>>('minus');
  private readonly plus = viewChild<ElementRef<HTMLButtonElement>>('plus');
  private readonly removeButton = viewChild<ElementRef<HTMLButtonElement>>('removeButton');

  /** Has prices to show: an available line, or one that went on request since it was added. */
  protected readonly priced = computed(() => this.line().pricing !== null);
  protected readonly inStock = computed(() => this.line().product?.in_stock ?? false);
  protected readonly image = computed(() => this.line().product?.image ?? null);
  protected readonly path = computed(() => {
    const slug = this.line().product?.slug;
    return slug ? `/produkt/${slug}` : null;
  });
  protected readonly name = computed(
    () => this.line().product?.name ?? this.line().pack?.title ?? 'Продукт',
  );
  protected readonly removeName = computed(() =>
    this.priced() ? this.name() : (this.line().product?.sku ?? this.name()),
  );
  protected readonly subtitle = computed(() => {
    const l = this.line();
    return l.config || l.product?.short_spec || '';
  });
  protected readonly reason = computed(() => this.line().unavailable_reason ?? NOT_AVAILABLE);

  protected readonly prices = computed(() => {
    const p = this.line().pricing;
    if (!p) return null;
    const inc = this.vat.incVat();
    return {
      unit: moneyCents(inc ? p.unit.inc_vat : p.unit.ex_vat),
      line: moneyCents(inc ? p.line.inc_vat : p.line.ex_vat),
      label: vatLabel(inc),
    };
  });

  /** Focus target for the table after a neighbouring row was removed. */
  focusRemove(): void {
    this.removeButton()?.nativeElement.focus();
  }

  protected async step(delta: 1 | -1, pressed: 'minus' | 'plus'): Promise<void> {
    if (this.pending()) return;
    const next = this.line().qty + delta;
    if (next < 1 || next > MAX_QTY) return;
    this.pending.set(true);
    let ok = false;
    try {
      ok = await this.basket.setQty('cart', this.line().id, next);
    } finally {
      this.pending.set(false);
    }
    if (ok) this.quantityChanged.emit(next);
    // The buttons were disabled while the request ran, so focus was lost: put it back after the re-enable.
    afterNextRender(
      () => {
        const minus = this.minus()?.nativeElement;
        const plus = this.plus()?.nativeElement;
        const target = pressed === 'minus' && minus && !minus.disabled ? minus : plus;
        target?.focus();
      },
      { injector: this.injector },
    );
  }
}
