import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { moneyCents } from '../../core/format/money';
import { VatModeService } from '../../core/vat-mode.service';
import { FavoritesStore } from '../../data/favorites.store';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { QuickEmptyComponent } from './quick-empty.component';

/** Popover body: the saved products with a remove button, or the empty state. */
@Component({
  selector: 'astex-favorites-preview',
  imports: [RouterLink, ButtonComponent, IconComponent, QuickEmptyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (rows().length) {
      <div class="list">
        @for (row of rows(); track row.card.id) {
          <div class="favorite">
            <a class="thumb" [routerLink]="row.path" tabindex="-1" aria-hidden="true">
              @if (row.card.image; as image) {
                <img [src]="image.thumb" [alt]="''" loading="lazy" />
              }
            </a>
            <div class="info">
              <a [routerLink]="row.path"
                ><strong>{{ row.card.name }}</strong></a
              >
              <span class="stock" [class.available]="row.card.in_stock">{{
                row.card.in_stock ? 'В наличност' : 'По заявка'
              }}</span>
              <strong class="price num">{{ row.price }}</strong>
            </div>
            <button
              type="button"
              class="remove"
              aria-label="Премахни от любими"
              (click)="remove(row.card.id)"
            >
              <astex-icon name="close" [size]="17" />
            </button>
          </div>
        }
      </div>
    } @else {
      <astex-quick-empty
        icon="heart"
        title="Нямате запазени продукти"
        text="Изберете сърцето до продукт, за да го запазите тук."
      />
    }
    <div class="footer">
      <a astexBtn routerLink="/lyubimi" class="block">Виж всички любими</a>
    </div>
  `,
  styles: `
    .list {
      padding: 0 12px;
    }
    .favorite {
      display: grid;
      grid-template-columns: 66px minmax(0, 1fr) 32px;
      gap: 12px;
      align-items: start;
      padding: 15px 0;
      border-bottom: 1px solid #ececf2;
    }
    .favorite:last-child {
      border-bottom: 0;
    }
    .thumb {
      display: grid;
      place-items: center;
      height: 60px;
      overflow: hidden;
      background: #fff;
      border: 1px solid #e9e9ef;
      border-radius: 7px;
    }
    img {
      width: 64px;
      height: 58px;
      object-fit: contain;
    }
    .info {
      display: grid;
      gap: 3px;
      min-width: 0;
    }
    .info a {
      font-size: 14px;
      line-height: 1.25;
      color: inherit;
    }
    .stock {
      font-size: 12px;
      color: var(--muted);
    }
    .stock.available {
      color: var(--success);
    }
    .price {
      font-family: var(--font-condensed);
      font-size: 22px;
      font-weight: 800;
      line-height: 1.1;
    }
    .remove {
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      padding: 0;
      color: var(--muted);
      background: transparent;
      border: 0;
      border-radius: 7px;
      cursor: pointer;
    }
    .remove:hover {
      color: var(--accent);
      background: #e8e4f7;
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
    @media (max-width: 760px) {
      .list {
        padding: 0 16px;
      }
      .favorite {
        grid-template-columns: 58px minmax(0, 1fr) 30px;
      }
    }
  `,
})
export class FavoritesPreviewComponent {
  private readonly favorites = inject(FavoritesStore);
  private readonly vat = inject(VatModeService);

  protected readonly rows = computed(() =>
    this.favorites
      .favorites()
      .filter((card) => this.favorites.isFavorite(card.id))
      .map((card) => ({
        card,
        path: `/produkt/${card.slug}`,
        price: moneyCents(this.vat.display(card.price.selling)),
      })),
  );

  protected remove(productId: number): void {
    void this.favorites.toggleFavorite(productId);
  }
}
