import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { plural } from '../../core/format/plural';
import { SeoService } from '../../core/seo/seo.service';
import { BasketStore } from '../../data/basket.store';
import { Card } from '../../data/baskets.api';
import { FavoritesStore } from '../../data/favorites.store';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { PanelComponent } from '../../shared/ui/panel/panel.component';
import { CustomerEmptyComponent } from '../customer/customer-empty.component';
import { CustomerShellComponent } from '../customer/customer-shell.component';
import { RecommendedProductsComponent } from '../customer/recommended-products.component';
import { FavoriteCardComponent } from './favorite-card.component';

/**
 * `/lyubimi`, client-rendered. Shows the visitor's visible favorites (the API already leaves out archived
 * products; they stay stored and come back when the product is restored). A removal is optimistic: the card
 * disappears at once through the favorites store, and focus moves to the next card's × (else the previous one's,
 * else the h1).
 */
@Component({
  selector: 'astex-favorites-page',
  imports: [
    RouterLink,
    CustomerShellComponent,
    CustomerEmptyComponent,
    RecommendedProductsComponent,
    FavoriteCardComponent,
    PanelComponent,
    ButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-customer-shell title="Любими продукти" [description]="subtitle()">
      <a customerAction astexBtn="secondary" routerLink="/katalog">Продължи пазаруването</a>
      @switch (status()) {
        @case ('loading') {
          <div class="customer-favorite-grid" aria-busy="true">
            @for (n of [1, 2, 3, 4]; track n) {
              <astex-panel class="skeleton"><span class="bar"></span></astex-panel>
            }
          </div>
        }
        @case ('error') {
          <astex-panel class="error" role="alert">
            <p>Любимите не могат да бъдат заредени. Опитайте отново.</p>
            <button astexBtn type="button" (click)="retry()">Опитай отново</button>
          </astex-panel>
        }
        @default {
          @if (cards().length) {
            <div class="customer-favorite-grid">
              @for (card of cards(); track card.id) {
                <astex-favorite-card [card]="card" (remove)="onRemove(card)" />
              }
            </div>
          } @else {
            <astex-customer-empty
              icon="heart"
              title="Нямате любими продукти"
              text="Натиснете сърцето до продукт, за да го запазите и намерите лесно по-късно."
            />
          }
          <astex-recommended-products [exclude]="productIds()" />
        }
      }
    </astex-customer-shell>
  `,
  styles: `
    .customer-favorite-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 20px;
    }
    .skeleton {
      min-height: 360px;
    }
    .bar {
      display: block;
      width: 60%;
      height: 22px;
      background: #eceef2;
      border-radius: 4px;
    }
    .error {
      display: grid;
      justify-items: start;
      gap: 14px;
    }
    .error p {
      margin: 0;
    }
    @media (max-width: 1100px) {
      .customer-favorite-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @media (max-width: 650px) {
      .customer-favorite-grid {
        gap: 12px;
      }
    }
    @media (max-width: 380px) {
      .customer-favorite-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class FavoritesPage {
  private readonly basket = inject(BasketStore);
  private readonly favorites = inject(FavoritesStore);
  private readonly seo = inject(SeoService);
  private readonly injector = inject(Injector);

  private readonly retrying = signal(false);
  private readonly shell = viewChild.required(CustomerShellComponent);
  private readonly cardRefs = viewChildren(FavoriteCardComponent);

  /** The visible favorites, minus the ones whose removal the server has not confirmed yet. */
  protected readonly cards = computed(() =>
    this.favorites.favorites().filter((c) => this.favorites.isFavorite(c.id)),
  );

  protected readonly productIds = computed(() => this.cards().map((c) => c.id));

  protected readonly status = computed<'loading' | 'error' | 'ready'>(() => {
    if (this.retrying() || !this.basket.loaded()) return 'loading';
    return this.basket.loadFailed() ? 'error' : 'ready';
  });

  protected readonly subtitle = computed(() => {
    const n = this.cards().length;
    return n === 0
      ? 'Запазете интересните за вас предложения на едно място.'
      : `${plural(n, 'запазен продукт', 'запазени продукта')}`;
  });

  constructor() {
    this.seo.setRobots('noindex');
    inject(DestroyRef).onDestroy(() => this.seo.setRobots(null));
  }

  protected onRemove(card: Card): void {
    const i = this.cards().findIndex((c) => c.id === card.id);
    const refs = this.cardRefs();
    const target = refs[i + 1] ?? refs[i - 1] ?? null;
    // The favorite disappears at once (optimistic); the store toasts «Премахнато от любими» after the server confirms.
    void this.favorites.toggleFavorite(card.id);
    afterNextRender(() => (target ? target.focusRemove() : this.shell().focusHeading()), {
      injector: this.injector,
    });
  }

  protected async retry(): Promise<void> {
    this.retrying.set(true);
    try {
      await this.basket.load();
    } finally {
      this.retrying.set(false);
    }
  }
}
