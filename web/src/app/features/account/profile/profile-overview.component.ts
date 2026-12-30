import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { isBrowser } from '../../../core/platform';
import { MyOrdersApi } from '../../../data/my-orders.service';
import { BasketStore } from '../../../data/basket.store';
import { FavoritesStore } from '../../../data/favorites.store';
import { SessionStore } from '../../../data/session.store';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PanelComponent } from '../../../shared/ui/panel/panel.component';
import { PROFILE_CONTENT_STYLES } from './profile.styles';

/** `/profil`: greeting, the three counters and the contact data. */
@Component({
  selector: 'astex-profile-overview',
  imports: [RouterLink, PanelComponent, IconComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (me(); as c) {
      <astex-panel class="welcome">
        <div>
          <h2>{{ c.first_name ? 'Здравейте, ' + c.first_name + '!' : 'Здравейте!' }}</h2>
          <p>Управлявайте профила, поръчките и запазените си продукти.</p>
        </div>
        <a astexBtn="secondary" routerLink="/profil/danni">Редактирай профила</a>
      </astex-panel>
      <div class="stats">
        <a routerLink="/profil/porachki">
          <astex-panel>
            <astex-icon name="cart" [size]="24" />
            <strong>{{ ordersCount() }}</strong>
            <span>Поръчки</span>
          </astex-panel>
        </a>
        <a routerLink="/lyubimi">
          <astex-panel>
            <astex-icon name="heart" [size]="24" />
            <strong>{{ favoritesCount() }}</strong>
            <span>Любими</span>
          </astex-panel>
        </a>
        <a routerLink="/kolichka">
          <astex-panel>
            <astex-icon name="cart" [size]="24" />
            <strong>{{ cartCount() }}</strong>
            <span>В количката</span>
          </astex-panel>
        </a>
      </div>
      <astex-panel class="profile-content">
        <div class="section-head">
          <h2>Данни за контакт</h2>
          <a routerLink="/profil/danni">Редактирай</a>
        </div>
        <dl class="details">
          <div>
            <dt>Име и фамилия</dt>
            <dd>{{ c.name }}</dd>
          </div>
          <div>
            <dt>Имейл</dt>
            <dd>{{ c.email }}</dd>
          </div>
          <div>
            <dt>Телефон</dt>
            <dd>{{ c.phone || '—' }}</dd>
          </div>
          <div>
            <dt>Адрес</dt>
            <dd>{{ address() }}</dd>
          </div>
          @if (c.company) {
            <div>
              <dt>Фирма</dt>
              <dd>{{ c.company }}</dd>
            </div>
          }
          @if (c.eik) {
            <div>
              <dt>ЕИК</dt>
              <dd>{{ c.eik }}</dd>
            </div>
          }
        </dl>
      </astex-panel>
    }
  `,
  styles: [
    PROFILE_CONTENT_STYLES,
    `
      .welcome {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 20px;
        border-left: 4px solid var(--accent);
      }
      .welcome h2 {
        margin: 0 0 5px;
        font-size: 28px;
      }
      .welcome p {
        margin: 0;
        color: var(--muted);
      }
      .welcome a {
        flex: none;
      }
      .stats {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 16px;
      }
      .stats a {
        display: block;
        text-decoration: none;
        color: inherit;
      }
      .stats astex-panel {
        display: grid;
        gap: 5px;
        align-content: start;
        border-top: 2px solid var(--accent);
        transition: border-color 0.15s;
      }
      .stats a:hover astex-panel {
        border-color: var(--accent);
      }
      .stats astex-icon {
        margin-bottom: 4px;
        color: var(--accent);
      }
      .stats strong {
        font-family: 'Sofia Sans Condensed', sans-serif;
        font-size: 34px;
        line-height: 1;
      }
      .stats span {
        font-size: 14px;
        color: var(--muted);
      }
      .section-head {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 12px;
      }
      .section-head h2 {
        margin: 0;
      }
      .details {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px;
        margin: 0;
      }
      .details div {
        padding: 14px;
        overflow-wrap: anywhere;
        background: #f7f8fb;
        border-radius: 6px;
      }
      .details dt {
        font-size: 13px;
        color: var(--muted);
      }
      .details dd {
        margin: 5px 0 0;
        font-weight: 700;
      }
      @media (max-width: 650px) {
        .welcome {
          flex-direction: column;
          align-items: flex-start;
        }
        .stats {
          gap: 8px;
        }
        .stats astex-panel {
          padding: 14px 10px;
        }
        .details {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class ProfileOverviewComponent {
  private readonly session = inject(SessionStore);
  private readonly baskets = inject(BasketStore);
  private readonly favorites = inject(FavoritesStore);

  protected readonly me = this.session.customer;
  private readonly orders = inject(MyOrdersApi);

  /** `meta.total` of `GET /api/me/orders?per_page=1`; 0 until it has answered (or if it fails). */
  protected readonly ordersCount = signal(0);
  protected readonly favoritesCount = this.favorites.favoritesCount;
  protected readonly cartCount = this.baskets.cartCount;

  constructor() {
    if (isBrowser()) {
      this.orders
        .list(1, 1)
        .then((res) => this.ordersCount.set(res.meta.total))
        .catch(() => undefined);
    }
  }

  protected readonly address = computed(() => {
    const c = this.me();
    const parts = [c?.city, c?.address].filter((p): p is string => !!p);
    return parts.length ? parts.join(', ') : '—';
  });
}
