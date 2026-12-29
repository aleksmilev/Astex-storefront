import { Injectable, computed, inject } from '@angular/core';
import { ToastService } from '../core/toast/toast.service';
import { BASKET_MESSAGES } from './basket.messages';
import { BasketStore } from './basket.store';

/**
 * The visitor's favorites. It reads the same state as BasketStore (no second request); a toggle shows
 * immediately through the store's pending overlay and is confirmed or rolled back by the server response.
 */
@Injectable({ providedIn: 'root' })
export class FavoritesStore {
  private readonly baskets = inject(BasketStore);
  private readonly toast = inject(ToastService);

  /** Visible favorites as product Cards, in the order they were added (server state). */
  readonly favorites = computed(() => this.baskets.state().favorites.items);

  private readonly ids = computed(() => {
    const ids = new Set(this.favorites().map((c) => c.id));
    for (const [id, on] of this.baskets.pendingFavorites()) {
      if (on) ids.add(id);
      else ids.delete(id);
    }
    return ids;
  });

  readonly favoritesCount = computed(() => this.ids().size);

  isFavorite(productId: number): boolean {
    return this.ids().has(productId);
  }

  async toggleFavorite(productId: number): Promise<boolean> {
    const on = !this.isFavorite(productId);
    const ok = await this.baskets.setFavorite(productId, on);
    if (ok) {
      this.toast.show(on ? BASKET_MESSAGES.favoriteOn : BASKET_MESSAGES.favoriteOff);
    }
    return ok;
  }
}
