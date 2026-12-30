import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { moneyCents, vatLabel } from '../../core/format/money';
import { VatModeService } from '../../core/vat-mode.service';
import { BasketStore } from '../../data/basket.store';
import { BasketKind, BasketLine } from '../../data/baskets.api';

export const NOT_AVAILABLE = 'Продуктът не е наличен.';
export const ON_REQUEST_CHECKOUT =
  'Продуктът е по заявка и не може да бъде поръчан. Премахнете го или го добавете в запитване за оферта.';
export const OPTIONS_CHANGED = 'Опциите на продукта са променени. Изберете ги отново.';

/**
 * One cart or quote line (demo `itemRows`): thumbnail, name link, config/spec subtitle, − qty + × controls and
 * the line total with the per-piece price. Used by the mini cart (`compact`), the quote list (12) and the
 * checkout summary (14, `forceVat`). Render it inside `@for (line of lines; track line.id)` so the buttons keep
 * their focus while the store updates the numbers.
 *
 * `<astex-basket-item-row [line]="line" kind="cart" [compact]="true" />`
 */
@Component({
  selector: 'astex-basket-item-row',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.compact]': 'compact()', '[class.stacked]': 'checkout()' },
  template: `
    <div class="thumb">
      @if (line().product?.image; as image) {
        <img [src]="image.thumb" [alt]="image.alt" loading="lazy" />
      } @else if (line().type === 'pack') {
        ПАКЕТ
      }
    </div>
    <div class="info">
      @if (link(); as path) {
        <a [routerLink]="path"
          ><strong>{{ name() }}</strong></a
        >
      } @else {
        <strong>{{ name() }}</strong>
      }
      <div
        class="muted"
        [class.unavailable]="!line().available || (checkout() && line().options_changed)"
      >
        {{ subtitle() }}
      </div>
      <div class="qty">
        @if (!gone()) {
          <button type="button" aria-label="Намали количеството" (click)="change(-1)">−</button>
          <span>{{ line().qty }}</span>
          <button type="button" aria-label="Увеличи количеството" (click)="change(1)">+</button>
        }
        <button type="button" class="remove" aria-label="Премахни" (click)="remove()">×</button>
      </div>
    </div>
    <div class="total">
      @if (line().available) {
        @if (prices(); as p) {
          <strong class="num">{{ p.line }}</strong>
          <div class="muted num">{{ p.unit }} / бр. {{ p.label }}</div>
        } @else {
          <strong>По оферта</strong>
        }
      }
    </div>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: 90px minmax(0, 1fr) auto;
      gap: 16px;
      align-items: center;
      padding: 16px 0;
      border-bottom: 1px solid var(--line);
    }
    .thumb {
      display: grid;
      place-items: center;
      overflow: hidden;
      font-weight: 700;
      font-size: 13px;
      text-align: center;
      background: #eef1f5;
      border-radius: 6px;
    }
    img {
      width: 90px;
      height: 70px;
      object-fit: contain;
      background: #fff;
    }
    .info a {
      color: inherit;
    }
    .muted {
      font-size: 14px;
      color: var(--muted);
    }
    .unavailable {
      color: var(--danger);
    }
    .qty {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 8px;
    }
    .qty button {
      min-width: 36px;
      min-height: 36px;
      padding: 0;
      color: var(--text);
      background: #f3f5f8;
      border: 1px solid var(--line);
      border-radius: 4px;
      cursor: pointer;
    }
    .qty .remove {
      margin-left: 3px;
      color: var(--muted);
      background: transparent;
      border: 0;
    }
    .total {
      text-align: right;
      white-space: nowrap;
    }
    :host(.compact) {
      grid-template-columns: 66px minmax(0, 1fr) auto;
      gap: 12px;
      align-items: start;
      border-bottom-color: #ececf2;
      font-size: 14px;
    }
    :host(.compact:last-child) {
      border-bottom: 0;
    }
    :host(.compact) .thumb {
      align-self: start;
      height: 60px;
      background: #fff;
      border: 1px solid #e9e9ef;
      border-radius: 7px;
    }
    :host(.compact) img {
      width: 64px;
      height: 58px;
    }
    :host(.compact) .muted {
      font-size: 12px;
    }
    :host(.compact) .qty {
      gap: 5px;
    }
    :host(.compact) .qty button {
      min-width: 28px;
      min-height: 28px;
      font-size: 15px;
      border-radius: 5px;
    }
    :host(.compact) .qty .remove {
      background: transparent;
    }
    :host(.stacked) {
      grid-template-columns: 60px minmax(0, 1fr);
      gap: 10px;
    }
    :host(.stacked) .total {
      grid-column: 2;
      text-align: left;
    }
    :host(.stacked) img {
      width: 58px;
    }
    @media (max-width: 760px) {
      :host {
        grid-template-columns: 60px minmax(0, 1fr);
        gap: 10px;
      }
      .total {
        grid-column: 2;
        text-align: left;
      }
      img {
        width: 58px;
      }
      :host(.compact) {
        grid-template-columns: 55px minmax(0, 1fr);
      }
    }
    @media (max-width: 380px) {
      :host(.compact) {
        grid-template-columns: 50px minmax(0, 1fr);
      }
      :host(.compact) img {
        width: 48px;
      }
    }
  `,
})
export class BasketItemRowComponent {
  readonly line = input.required<BasketLine>();
  readonly kind = input.required<BasketKind>();
  /** Show prices with VAT whatever the switch says (checkout, segment 14). */
  readonly forceVat = input(false);
  /** Checkout summary: unavailable lines get the checkout wording (rule 12) and changed options are flagged. */
  readonly checkout = input(false);
  /** The small variant used inside the header popover. */
  readonly compact = input(false);

  private readonly basket = inject(BasketStore);
  private readonly vat = inject(VatModeService);

  /** Archived, hidden or deleted: only «×» is left (an on-request line in the cart still has prices and keeps its controls). */
  protected readonly gone = computed(() => !this.line().available && this.line().pricing === null);

  protected readonly name = computed(() => {
    const line = this.line();
    const name = line.product?.name ?? line.pack?.title ?? '';
    return !line.available && line.product?.sku ? `${name} (${line.product.sku})` : name;
  });

  /** Products link to their page (not when hidden: no slug); packs link to the packs page. */
  protected readonly link = computed(() => {
    const line = this.line();
    if (line.type === 'pack') return '/paketi';
    return line.product?.slug ? `/produkt/${line.product.slug}` : null;
  });

  protected readonly subtitle = computed(() => {
    const line = this.line();
    if (this.checkout()) {
      if (!line.available) {
        return line.product?.slug && !line.product.in_stock ? ON_REQUEST_CHECKOUT : NOT_AVAILABLE;
      }
      if (line.options_changed) return OPTIONS_CHANGED;
    }
    if (!line.available) return line.unavailable_reason ?? '';
    return line.config || line.product?.short_spec || 'По индивидуална оферта';
  });

  protected readonly prices = computed(() => {
    const pricing = this.line().pricing;
    if (!pricing) return null;
    const inc = this.forceVat() || this.vat.incVat();
    const pick = (m: { ex_vat: number; inc_vat: number }) => moneyCents(inc ? m.inc_vat : m.ex_vat);
    return { line: pick(pricing.line), unit: pick(pricing.unit), label: vatLabel(inc) };
  });

  protected change(delta: number): void {
    const line = this.line();
    if (line.qty + delta < 1) {
      this.remove();
    } else {
      void this.basket.setQty(this.kind(), line.id, line.qty + delta);
    }
  }

  protected remove(): void {
    void this.basket.remove(this.kind(), this.line().id);
  }
}
