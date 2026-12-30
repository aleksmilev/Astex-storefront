import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs';
import { plural } from '../../core/format/plural';
import { BasketStore } from '../../data/basket.store';
import { FavoritesStore } from '../../data/favorites.store';
import { SessionStore } from '../../data/session.store';
import { PopoverComponent } from '../../shared/ui/popover/popover.component';
import { AccountPreviewComponent } from './account-preview.component';
import { FavoritesPreviewComponent } from './favorites-preview.component';
import { HeaderPopoverService } from './header-popover.service';
import { MiniCartComponent } from './mini-cart.component';

/**
 * The single `#header-preview` dialog under the header actions (mini cart, favorites, guest account).
 * It closes on Esc, "×", an outside click and any navigation; `HeaderPopoverService` opens it.
 */
@Component({
  selector: 'astex-header-popover',
  imports: [
    PopoverComponent,
    MiniCartComponent,
    FavoritesPreviewComponent,
    AccountPreviewComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-popover
      dialogId="header-preview"
      keepOpenFor="[data-preview]"
      [anchor]="popover.anchor()"
      [open]="popover.kind() !== null"
      [title]="title()"
      [subtitle]="subtitle()"
      [icon]="icon()"
      [width]="popover.kind() === 'account' ? 360 : 410"
      (closed)="popover.close(false)"
    >
      @switch (popover.kind()) {
        @case ('cart') {
          <astex-mini-cart />
        }
        @case ('favorites') {
          <astex-favorites-preview />
        }
        @case ('account') {
          <astex-account-preview />
        }
      }
    </astex-popover>
  `,
})
export class HeaderPopoverComponent {
  protected readonly popover = inject(HeaderPopoverService);
  private readonly basket = inject(BasketStore);
  private readonly favorites = inject(FavoritesStore);

  private readonly session = inject(SessionStore);

  protected readonly title = computed(
    () =>
      ({
        cart: 'Вашата количка',
        favorites: 'Любими продукти',
        account: this.session.signedIn() ? 'Моят профил' : 'Вход',
      })[this.popover.kind() ?? 'cart'],
  );

  protected readonly subtitle = computed(() => {
    switch (this.popover.kind()) {
      case 'cart':
        return plural(this.basket.cartCount(), 'продукт', 'продукта');
      case 'favorites':
        return plural(this.favorites.favoritesCount(), 'запазен продукт', 'запазени продукта');
      default:
        return 'Клиентски профил';
    }
  });

  protected readonly icon = computed(
    () => ({ cart: 'cart', favorites: 'heart', account: 'user' })[this.popover.kind() ?? 'cart'],
  );

  constructor() {
    inject(Router)
      .events.pipe(filter((e) => e instanceof NavigationStart))
      .subscribe(() => this.popover.close(false));
  }
}
