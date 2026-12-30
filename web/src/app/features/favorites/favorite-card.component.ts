import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { BasketStore } from '../../data/basket.store';
import { Card } from '../../data/baskets.api';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { PriceComponent } from '../../shared/ui/price/price.component';

/**
 * A saved product on the favorites page (demo `.customer-favorite`): image, remove button, brand, name, short
 * spec, real availability, price in the VAT mode, «В количката» (disabled for on-request products) and «Детайли».
 * The page removes the favorite (it moves focus too); adding to the cart goes to the store, which shows the toast.
 */
@Component({
  selector: 'astex-favorite-card',
  imports: [RouterLink, ButtonComponent, IconComponent, PriceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'customer-favorite', '[attr.data-product-id]': 'card().id' },
  template: `
    <a class="customer-favorite-image" [routerLink]="path()" tabindex="-1" aria-hidden="true">
      @if (card().image; as image) {
        <img
          [src]="image.card"
          [alt]="''"
          [attr.width]="image.width"
          [attr.height]="image.height"
          loading="lazy"
        />
      }
    </a>
    <button
      #removeButton
      type="button"
      class="saved-remove"
      aria-label="Премахни от любими"
      (click)="remove.emit()"
    >
      <astex-icon name="close" [size]="18" />
    </button>
    <div class="customer-favorite-detail">
      @if (card().brand; as brand) {
        <span class="product-brand">{{ brand.name }}</span>
      } @else {
        <span class="product-brand">{{ card().category.name }}</span>
      }
      <a class="customer-product-name" [routerLink]="path()">{{ card().name }}</a>
      <p class="muted">{{ card().short_spec }}</p>
      <span class="quick-stock" [class.available]="card().in_stock">{{
        card().in_stock ? 'В наличност' : 'По заявка'
      }}</span>
      <astex-price
        class="customer-favorite-price"
        size="row"
        [price]="card().price.selling"
        [showAlt]="false"
      />
      <div class="customer-favorite-actions">
        <button astexBtn type="button" [disabled]="!card().in_stock" (click)="addToCart()">
          <astex-icon name="cart" [size]="17" />В количката
        </button>
        <a astexBtn="secondary" [routerLink]="path()">Детайли</a>
      </div>
    </div>
  `,
  styles: `
    :host {
      position: relative;
      display: flex;
      flex-direction: column;
      min-width: 0;
      overflow: hidden;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: var(--radius);
    }
    .customer-favorite-image {
      display: grid;
      place-items: center;
      aspect-ratio: 16 / 10;
      padding: 18px;
      border-bottom: 1px solid #e8ebf1;
    }
    .customer-favorite-image img {
      width: 100%;
      height: 100%;
      max-height: 210px;
      object-fit: contain;
    }
    .saved-remove {
      position: absolute;
      top: 8px;
      right: 8px;
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      padding: 0;
      color: var(--muted);
      background: none;
      border: 0;
      cursor: pointer;
    }
    .saved-remove astex-icon {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: 50%;
    }
    .saved-remove:hover astex-icon {
      color: var(--accent);
      background: #f0edff;
    }
    .customer-favorite-detail {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 8px;
      padding: 18px;
    }
    .product-brand {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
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
      margin: 0;
      font-size: 13px;
      line-height: 1.4;
      color: var(--muted);
    }
    .quick-stock {
      font-size: 13px;
      font-weight: 700;
      color: var(--warning);
    }
    .quick-stock.available {
      color: var(--success);
    }
    .customer-favorite-price {
      margin-top: auto;
      padding-top: 12px;
    }
    .customer-favorite-actions {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 8px;
    }
    .customer-favorite-actions [astexBtn] {
      min-width: 0;
      padding: 10px 12px;
      font-size: 14px;
    }
    .customer-favorite-actions [astexBtn]:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    @media (max-width: 650px) {
      .customer-favorite-detail {
        padding: 12px;
      }
      .customer-favorite-image {
        padding: 10px;
      }
      .customer-favorite-actions {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class FavoriteCardComponent {
  private readonly basket = inject(BasketStore);

  readonly card = input.required<Card>();
  /** The user pressed the round × button. */
  readonly remove = output<void>();

  private readonly removeButton = viewChild.required<ElementRef<HTMLButtonElement>>('removeButton');

  protected path(): string {
    return `/produkt/${this.card().slug}`;
  }

  /** Focus target for the page after a neighbouring card was removed. */
  focusRemove(): void {
    this.removeButton().nativeElement.focus();
  }

  protected addToCart(): void {
    if (!this.card().in_stock) return;
    // No choices: the server applies the default options. The store shows the toast after the server confirms.
    void this.basket.addToCart(this.card().id, [], 1);
  }
}
