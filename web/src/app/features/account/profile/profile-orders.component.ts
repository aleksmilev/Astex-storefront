import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { formatDate } from '../../../core/format/dates';
import { moneyCents } from '../../../core/format/money';
import { isBrowser } from '../../../core/platform';
import { MyOrderListItem, MyOrdersApi } from '../../../data/my-orders.service';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PageLink, PaginationComponent } from '../../../shared/ui/pagination/pagination.component';
import { PanelComponent } from '../../../shared/ui/panel/panel.component';

export const ORDERS_LOAD_ERROR = 'Поръчките не могат да бъдат заредени. Опитайте отново.';

/** `/profil/porachki`: the customer's orders, 10 per page, or the empty state while there are none. */
@Component({
  selector: 'astex-profile-orders',
  imports: [PanelComponent, IconComponent, ButtonComponent, RouterLink, PaginationComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-panel class="profile-content">
      <h2>Моите поръчки</h2>
      @switch (status()) {
        @case ('loading') {
          <div class="skeleton" aria-busy="true"><span></span><span></span><span></span></div>
        }
        @case ('error') {
          <div class="failed" role="alert">
            <p>{{ loadError }}</p>
            <button astexBtn type="button" (click)="load()">Опитай отново</button>
          </div>
        }
        @default {
          @if (orders().length) {
            <div class="profile-order-list">
              @for (o of orders(); track o.number) {
                <article>
                  <div>
                    <a [routerLink]="['/profil/porachki', o.number]"
                      ><strong>#{{ o.number }}</strong></a
                    >
                    <small>{{ date(o.created_at) }}</small>
                  </div>
                  <div>
                    <span>{{ o.items_qty }} бр.</span>
                    <strong>{{ price(o.total.inc_vat) }}</strong>
                  </div>
                  <span class="profile-order-state">{{ o.status_label }}</span>
                </article>
              }
            </div>
            <astex-pagination [page]="page()" [lastPage]="lastPage()" [buildLink]="buildLink" />
          } @else {
            <div class="profile-no-orders">
              <astex-icon name="cart" [size]="36" />
              <h3>Все още нямате поръчки.</h3>
              <p>Когато направите поръчка, ще я намерите тук.</p>
              <a astexBtn routerLink="/katalog">Разгледай каталога</a>
            </div>
          }
        }
      }
    </astex-panel>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    h2 {
      margin: 0 0 12px;
      font-size: 28px;
    }
    .profile-no-orders {
      display: grid;
      justify-items: center;
      gap: 8px;
      padding: 28px 10px;
      text-align: center;
    }
    .profile-no-orders astex-icon {
      color: var(--accent);
    }
    .profile-no-orders h3,
    .profile-no-orders p {
      margin: 4px 0;
    }
    .profile-no-orders p {
      color: var(--muted);
    }
    article {
      display: grid;
      grid-template-columns: 1fr 1fr auto;
      align-items: center;
      gap: 12px;
      padding: 16px 0;
      border-bottom: 1px solid var(--line);
    }
    article div {
      display: grid;
      gap: 4px;
    }
    small {
      color: var(--muted);
    }
    .profile-order-state {
      padding: 5px 9px;
      font-size: 12px;
      font-weight: 700;
      color: var(--accent);
      background: #f0edff;
      border-radius: 5px;
    }
    .skeleton {
      display: grid;
      gap: 12px;
    }
    .skeleton span {
      height: 56px;
      background: #eceef2;
      border-radius: 4px;
    }
    .failed {
      display: grid;
      justify-items: start;
      gap: 12px;
    }
    .failed p {
      margin: 0;
    }
    article a {
      color: inherit;
    }
    @media (max-width: 650px) {
      article {
        grid-template-columns: 1fr 1fr;
      }
      .profile-order-state {
        grid-column: 1 / -1;
        justify-self: start;
      }
    }
  `,
})
export class ProfileOrdersComponent {
  private readonly api = inject(MyOrdersApi);
  private readonly route = inject(ActivatedRoute);
  private readonly browser = isBrowser();

  protected readonly loadError = ORDERS_LOAD_ERROR;
  protected readonly orders = signal<MyOrderListItem[]>([]);
  protected readonly lastPage = signal(1);
  protected readonly status = signal<'loading' | 'error' | 'ready'>('loading');

  /** The page number from `?stranitsa=`; anything invalid is page 1. */
  protected readonly page = toSignal(
    this.route.queryParamMap.pipe(
      map((params) => Math.max(1, Math.floor(Number(params.get('stranitsa'))) || 1)),
    ),
    { initialValue: 1 },
  );

  protected readonly date = formatDate;
  protected readonly price = moneyCents;
  protected readonly buildLink = (n: number): PageLink => ({
    path: '/profil/porachki',
    queryParams: n > 1 ? { stranitsa: n } : {},
  });

  constructor() {
    effect(() => {
      this.page();
      untracked(() => void this.load());
    });
  }

  protected async load(): Promise<void> {
    if (!this.browser) return;
    this.status.set('loading');
    try {
      const res = await this.api.list(this.page());
      this.orders.set(res.data);
      this.lastPage.set(res.meta.last_page);
      this.status.set('ready');
    } catch {
      this.status.set('error');
    }
  }
}
