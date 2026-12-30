import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatDate } from '../../../core/format/dates';
import { money } from '../../../core/format/money';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PanelComponent } from '../../../shared/ui/panel/panel.component';

/** One row of the orders list. Segment 14 maps `GET /api/me/orders` to this. */
export interface OrderListItem {
  number: string;
  /** ISO timestamp or `YYYY-MM-DD`. */
  date: string;
  qty: number;
  /** Order total in integer cents. */
  total_cents: number;
  /** Bulgarian status label. */
  state: string;
}

/** `/profil/porachki`: the orders list, or the empty state while there are no orders. */
@Component({
  selector: 'astex-profile-orders',
  imports: [PanelComponent, IconComponent, ButtonComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-panel class="profile-content">
      <h2>Моите поръчки</h2>
      @if (orders().length) {
        <div class="profile-order-list">
          @for (o of orders(); track o.number) {
            <article>
              <div>
                <strong>{{ o.number }}</strong>
                <small>{{ date(o.date) }}</small>
              </div>
              <div>
                <span>{{ o.qty }} бр.</span>
                <strong>{{ price(o.total_cents) }}</strong>
              </div>
              <span class="profile-order-state">{{ o.state }}</span>
            </article>
          }
        </div>
      } @else {
        <div class="profile-no-orders">
          <astex-icon name="cart" [size]="36" />
          <h3>Все още нямате поръчки.</h3>
          <p>Когато направите поръчка, ще я намерите тук.</p>
          <a astexBtn routerLink="/katalog">Разгледай каталога</a>
        </div>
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
  // Segment 14 wires GET /api/me/orders here.
  // `withComponentInputBinding()` sets inputs that match no route data to `undefined`: normalize to an empty list.
  readonly orders = input<OrderListItem[], OrderListItem[] | undefined>([], {
    transform: (value) => value ?? [],
  });

  protected readonly date = formatDate;
  protected readonly price = money;
}
