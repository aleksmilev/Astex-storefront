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
import { ApiError, toApiError } from '../../../core/api/api.service';
import { formatDate, formatDateTime } from '../../../core/format/dates';
import { moneyCents } from '../../../core/format/money';
import { isBrowser } from '../../../core/platform';
import { MyOrder, MyOrderItem, MyOrdersApi } from '../../../data/my-orders.service';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { PanelComponent } from '../../../shared/ui/panel/panel.component';
import { PROFILE_CONTENT_STYLES } from './profile.styles';

export const ORDER_NOT_FOUND = 'Поръчката не е намерена.';

/**
 * `/profil/porachki/:number`: one of the customer's orders (segment 14, rule 30). Prices are shown with VAT, like
 * the checkout. The history lists status changes only; the server never sends internal notes or the proforma.
 */
@Component({
  selector: 'astex-order-detail',
  imports: [PanelComponent, ButtonComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (status()) {
      @case ('loading') {
        <astex-panel class="profile-content" aria-busy="true">
          <div class="skeleton"><span></span><span></span><span></span></div>
        </astex-panel>
      }
      @case ('missing') {
        <astex-panel class="profile-content">
          <h2>{{ notFound }}</h2>
          <a astexBtn="secondary" routerLink="/profil/porachki">Към моите поръчки</a>
        </astex-panel>
      }
      @case ('error') {
        <astex-panel class="profile-content" role="alert">
          <p>Поръчката не може да бъде заредена. Опитайте отново.</p>
          <button astexBtn type="button" (click)="load()">Опитай отново</button>
        </astex-panel>
      }
      @default {
        @if (order(); as o) {
          <astex-panel class="profile-content">
            <div class="head">
              <div>
                <h2>Поръчка #{{ o.number }}</h2>
                <small>{{ date(o.created_at) }}</small>
              </div>
              <span class="profile-order-state">{{ o.status_label }}</span>
            </div>

            <div class="items">
              @for (item of o.items; track $index) {
                <div class="item">
                  <div class="thumb">
                    @if (item.image) {
                      <img [src]="item.image" alt="" loading="lazy" />
                    }
                  </div>
                  <div class="info">
                    @if (item.slug) {
                      <a [routerLink]="['/produkt', item.slug]"
                        ><strong>{{ item.name }}</strong></a
                      >
                    } @else {
                      <strong>{{ item.name }}</strong>
                    }
                    @if (options(item)) {
                      <small>{{ options(item) }}</small>
                    }
                    <small>{{ item.qty }} бр.</small>
                  </div>
                  <div class="amounts">
                    <strong class="num">{{ money(item.line.inc_vat) }}</strong>
                    <small class="num">{{ money(item.unit.inc_vat) }} / бр. с ДДС</small>
                  </div>
                </div>
              }
            </div>

            <dl class="totals">
              <div>
                <dt>Стоки без ДДС</dt>
                <dd class="num">{{ money(o.totals.subtotal.ex_vat) }}</dd>
              </div>
              <div>
                <dt>Доставка</dt>
                <dd class="num">
                  {{ o.totals.shipping.ex_vat > 0 ? money(o.totals.shipping.ex_vat) : 'Безплатно' }}
                </dd>
              </div>
              <div>
                <dt>ДДС 20 %</dt>
                <dd class="num">{{ money(o.totals.vat.ex_vat) }}</dd>
              </div>
              <div class="grand">
                <dt>Общо с ДДС</dt>
                <dd class="num">{{ money(o.totals.total.inc_vat) }}</dd>
              </div>
            </dl>

            <h3>Доставка и фактура</h3>
            <dl class="details">
              <div>
                <dt>Доставка</dt>
                <dd>{{ o.delivery.method_label }}, {{ o.delivery.city }}</dd>
              </div>
              <div>
                <dt>Адрес</dt>
                <dd>{{ o.delivery.address || '—' }}</dd>
              </div>
              <div>
                <dt>Име и фамилия</dt>
                <dd>{{ o.customer.name }}</dd>
              </div>
              <div>
                <dt>Телефон</dt>
                <dd>{{ o.customer.phone }}</dd>
              </div>
              <div>
                <dt>Имейл</dt>
                <dd>{{ o.customer.email }}</dd>
              </div>
              @if (o.customer.company) {
                <div>
                  <dt>Фирма</dt>
                  <dd>{{ o.customer.company }}</dd>
                </div>
              }
              @if (o.customer.eik) {
                <div>
                  <dt>ЕИК</dt>
                  <dd>{{ o.customer.eik }}</dd>
                </div>
              }
              @if (o.notes) {
                <div class="wide">
                  <dt>Допълнителна информация</dt>
                  <dd>{{ o.notes }}</dd>
                </div>
              }
            </dl>

            <h3>Плащане</h3>
            <p class="payment">
              {{ o.payment_label }}
              @if (o.shipment_ref) {
                · Номер на пратка: {{ o.shipment_ref }}
              }
            </p>

            <h3>История</h3>
            <ul class="history">
              @for (h of o.history; track $index) {
                <li>{{ dateTime(h.at) }} · {{ h.label }}</li>
              }
            </ul>

            <a astexBtn="secondary" routerLink="/profil/porachki">Към моите поръчки</a>
          </astex-panel>
        }
      }
    }
  `,
  styles: [
    PROFILE_CONTENT_STYLES,
    `
      .head {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
      }
      .head h2 {
        margin: 0 0 4px;
      }
      small,
      .head small {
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
      .item {
        display: grid;
        grid-template-columns: 70px minmax(0, 1fr) auto;
        align-items: center;
        gap: 14px;
        padding: 14px 0;
        border-bottom: 1px solid var(--line);
      }
      .thumb {
        display: grid;
        place-items: center;
        height: 56px;
        overflow: hidden;
        background: #eef1f5;
        border-radius: 6px;
      }
      .thumb img {
        width: 70px;
        height: 56px;
        object-fit: contain;
        background: #fff;
      }
      .info {
        display: grid;
        gap: 3px;
      }
      .info a {
        color: inherit;
      }
      .amounts {
        display: grid;
        gap: 3px;
        text-align: right;
        white-space: nowrap;
      }
      .totals,
      .details {
        display: grid;
        margin: 16px 0 0;
      }
      .totals > div {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        padding: 9px 0;
        border-bottom: 1px solid #eceef2;
      }
      .totals .grand {
        font-size: 18px;
        font-weight: 800;
        border-bottom: 0;
      }
      dt {
        color: var(--muted);
      }
      dd {
        margin: 0;
      }
      .details {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px 20px;
      }
      .details .wide {
        grid-column: 1 / -1;
      }
      .details dt {
        font-size: 13px;
      }
      .payment {
        margin: 0;
      }
      .history {
        display: grid;
        gap: 6px;
        margin: 0 0 22px;
        padding-left: 18px;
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
      @media (max-width: 650px) {
        .item {
          grid-template-columns: 56px minmax(0, 1fr);
        }
        .amounts {
          grid-column: 2;
          text-align: left;
        }
        .details {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class OrderDetailComponent {
  private readonly api = inject(MyOrdersApi);
  private readonly route = inject(ActivatedRoute);
  private readonly browser = isBrowser();

  protected readonly notFound = ORDER_NOT_FOUND;
  protected readonly order = signal<MyOrder | null>(null);
  protected readonly status = signal<'loading' | 'missing' | 'error' | 'ready'>('loading');

  private readonly number = toSignal(this.route.paramMap.pipe(map((p) => p.get('number') ?? '')), {
    initialValue: '',
  });

  protected readonly money = moneyCents;
  protected readonly date = formatDate;
  protected readonly dateTime = formatDateTime;

  constructor() {
    effect(() => {
      this.number();
      untracked(() => void this.load());
    });
  }

  protected options(item: MyOrderItem): string {
    return item.options.map((o) => `${o.label}: ${o.choice}`).join(', ');
  }

  protected async load(): Promise<void> {
    if (!this.browser || !this.number()) return;
    this.status.set('loading');
    try {
      this.order.set(await this.api.get(this.number()));
      this.status.set('ready');
    } catch (e) {
      const error: ApiError = toApiError(e);
      this.status.set(error.status === 404 ? 'missing' : 'error');
    }
  }
}
