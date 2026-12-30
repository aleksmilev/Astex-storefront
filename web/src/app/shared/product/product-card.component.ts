import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { BasketStore } from '../../data/basket.store';
import { Card } from '../../data/baskets.api';
import { FavoritesStore } from '../../data/favorites.store';
import { PriceComponent } from '../ui/price/price.component';
import { VariantImageDirective } from '../ui/variant-image/variant-image.directive';

/**
 * The product card (demo `card()`), reused by the home page, listings, related products, favorites and the
 * recommendations. `<astex-product-card [card]="card" />`. It reads favorites and VAT mode from the stores and
 * calls the basket stores itself (the stores show the toasts). The host carries `data-product` (SKU) and
 * `data-product-id`, and the image area has the class `product-visual`: hooks for the visual editor (segment 15).
 */
@Component({
  selector: 'astex-product-card',
  imports: [RouterLink, PriceComponent, VariantImageDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-product-id]': 'card().id', '[attr.data-product]': 'card().sku' },
  template: `
    <div class="visual product-visual" (click)="openProduct($event)">
      <a class="image-link" [routerLink]="path()" [attr.aria-label]="card().name">
        @if (card().image; as image) {
          <img
            [astexVariant]="image"
            [alt]="image.alt"
            [priority]="priority()"
            sizes="(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 280px"
          />
        }
      </a>
      @if (card().price.promo) {
        <span class="tag">Промоция{{ card().price.badge ? ' ' + card().price.badge : '' }}</span>
      }
      <button
        type="button"
        class="favorite"
        aria-label="Добави в любими"
        [attr.aria-pressed]="favorite()"
        [title]="favorite() ? 'Премахни от любими' : 'Добави в любими'"
        (click)="toggleFavorite()"
      >
        {{ favorite() ? '♥' : '♡' }}
      </button>
    </div>
    <div class="body">
      @if (card().brand; as brand) {
        <span class="brand">{{ brand.name }}</span>
      }
      <a class="name" [routerLink]="path()">{{ card().name }}</a>
      <span class="spec">{{ card().short_spec }}</span>
      <span class="availability" [class.instock]="card().in_stock">{{
        card().in_stock ? 'В наличност' : 'По заявка'
      }}</span>
      <astex-price class="pricing" [price]="card().price.selling" [old]="card().price.regular" />
      <div class="actions">
        @if (card().in_stock) {
          <button type="button" class="btn" aria-label="Добави в количката" (click)="addToCart()">
            В количката
          </button>
        } @else {
          <a class="btn secondary" [routerLink]="path()" fragment="product-question">Попитай</a>
        }
        <button
          type="button"
          class="btn secondary"
          aria-label="Добави в запитване за оферта"
          title="Добави в запитване за оферта"
          (click)="addToQuote()"
        >
          Оферта
        </button>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-width: 0;
      overflow: hidden;
      background: #fff;
      border: 1px solid #dfe3ea;
      border-radius: 6px;
      transition: border-color 0.15s;
    }
    :host(:hover) {
      border-color: #8e7cdb;
    }
    .visual {
      position: relative;
      display: grid;
      place-items: center;
      aspect-ratio: 4 / 3;
      overflow: hidden;
      cursor: pointer;
      background: #fff;
      border-bottom: 1px solid #eef1f5;
    }
    .image-link {
      display: grid;
      place-items: center;
      width: 100%;
      height: 100%;
      padding: 20px;
    }
    img {
      width: 100%;
      height: 100%;
      max-height: 190px;
      object-fit: contain;
    }
    .tag {
      position: absolute;
      top: 10px;
      left: 10px;
      padding: 4px 9px;
      font-size: 12px;
      font-weight: 800;
      color: #181626;
      background: var(--lime);
      border-radius: 4px;
    }
    .favorite {
      position: absolute;
      top: 10px;
      right: 10px;
      width: 38px;
      height: 38px;
      padding: 0;
      font-size: 22px;
      line-height: 1;
      color: #33415a;
      cursor: pointer;
      background: #fff;
      border: 1px solid #dfe3ea;
      border-radius: 50%;
    }
    .favorite[aria-pressed='true'] {
      color: #5b3fd6;
      background: #eee9ff;
    }
    .body {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 8px;
      padding: 16px;
    }
    .brand {
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.07em;
      text-transform: uppercase;
      color: #5b6676;
    }
    .name {
      font-size: 17px;
      font-weight: 700;
      line-height: 1.25;
      color: #181626;
    }
    .name:hover {
      color: var(--accent);
      text-decoration: underline;
    }
    .spec {
      font-size: 13px;
      line-height: 1.4;
      color: var(--muted);
      overflow-wrap: anywhere;
    }
    .availability {
      font-size: 14px;
      font-weight: 700;
      color: var(--warning);
    }
    .availability.instock {
      color: var(--success);
    }
    .pricing {
      margin-top: auto;
      padding-top: 10px;
    }
    .actions {
      display: flex;
      gap: 6px;
    }
    .btn {
      display: inline-flex;
      flex: 1;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      padding: 8px;
      font-size: 13px;
      font-weight: 700;
      text-align: center;
      white-space: nowrap;
      color: #fff;
      cursor: pointer;
      background: var(--accent);
      border: 2px solid var(--accent);
      border-radius: 6px;
      text-decoration: none;
    }
    .btn:hover {
      filter: brightness(0.94);
      text-decoration: none;
    }
    .btn.secondary {
      flex: none;
      padding: 8px 10px;
      color: var(--accent);
      background: #fff;
      border: 1px solid #bcb2e7;
    }
    @media (max-width: 760px) {
      .body {
        padding: 10px;
        gap: 6px;
      }
      .actions {
        flex-wrap: wrap;
      }
      .btn {
        white-space: normal;
      }
    }
  `,
})
export class ProductCardComponent {
  readonly card = input.required<Card>();
  /** The image is likely the largest paint of the page (first row of a listing): load it first. */
  readonly priority = input(false);

  private readonly router = inject(Router);
  private readonly basket = inject(BasketStore);
  private readonly favorites = inject(FavoritesStore);

  protected path(): string {
    return `/produkt/${this.card().slug}`;
  }

  protected favorite(): boolean {
    return this.favorites.isFavorite(this.card().id);
  }

  protected toggleFavorite(): void {
    void this.favorites.toggleFavorite(this.card().id);
  }

  protected addToCart(): void {
    void this.basket.addToCart(this.card().id);
  }

  protected addToQuote(): void {
    void this.basket.addToQuote({ productId: this.card().id });
  }

  /** A click anywhere on the image area opens the product, except on the heart or the link itself. */
  protected openProduct(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (target.closest('button, a') || event.ctrlKey || event.metaKey || event.shiftKey) return;
    void this.router.navigateByUrl(this.path());
  }
}
