import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BasketStore } from '../../data/basket.store';
import { FavoritesStore } from '../../data/favorites.store';
import { IconComponent } from '../../shared/ui/icon/icon.component';

/**
 * Favorites, login and cart actions with count badges (hidden at 0). The quote list has no badge (demo).
 * Counts are 0 during SSR and fill in after `BasketStore.load()` in the browser. The popover wiring
 * (`data-preview`) arrives in task 08.4.
 */
@Component({
  selector: 'astex-header-actions',
  imports: [RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      class="action"
      routerLink="/lyubimi"
      data-preview="favorites"
      [attr.aria-label]="'Любими (' + favorites() + ')'"
    >
      <span class="icon">
        <astex-icon name="heart" [size]="24" />
        <span class="count" [hidden]="!favorites()">{{ favorites() }}</span>
      </span>
      <span class="title">Любими</span>
    </a>
    <a class="action" routerLink="/vhod" data-preview="account">
      <span class="icon"><astex-icon name="user" [size]="24" /></span>
      <span class="title">Вход</span>
    </a>
    <a
      class="action"
      routerLink="/kolichka"
      data-preview="cart"
      [attr.aria-label]="'Количка (' + cart() + ')'"
    >
      <span class="icon">
        <astex-icon name="cart" [size]="24" />
        <span class="count" [hidden]="!cart()">{{ cart() }}</span>
      </span>
      <span class="title">Количка</span>
    </a>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 7px;
    }
    .action {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-width: 76px;
      min-height: 44px;
      padding: 7px 10px;
      font-size: 13px;
      font-weight: 700;
      white-space: nowrap;
      color: var(--ink);
      border-radius: 5px;
      text-decoration: none;
    }
    .action:hover,
    .action[aria-expanded='true'] {
      color: var(--accent);
      background: #f2effd;
      text-decoration: none;
    }
    .icon {
      position: relative;
      display: grid;
      place-items: center;
    }
    .count {
      position: absolute;
      top: -7px;
      right: -11px;
      display: grid;
      place-items: center;
      min-width: 19px;
      height: 19px;
      padding: 0 3px;
      font-size: 11px;
      font-weight: 800;
      color: #fff;
      background: var(--accent);
      border: 2px solid #fff;
      border-radius: 20px;
    }
    @media (max-width: 1100px) {
      .action {
        min-width: 64px;
        padding: 6px;
      }
    }
    @media (max-width: 760px) {
      :host {
        gap: 0;
      }
      .action {
        min-width: 48px;
        min-height: 45px;
        padding: 4px 5px;
        font-size: 11px;
      }
    }
    @media (max-width: 390px) {
      .action {
        min-width: 39px;
      }
      .title {
        font-size: 10px;
      }
    }
  `,
})
export class HeaderActionsComponent {
  protected readonly favorites = inject(FavoritesStore).favoritesCount;
  protected readonly cart = inject(BasketStore).cartCount;
}
