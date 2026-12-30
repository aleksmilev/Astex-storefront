import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CustomerShellComponent } from '../../customer/customer-shell.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PanelComponent } from '../../../shared/ui/panel/panel.component';

/**
 * Demo `.customer-auth-layout`: the card (icon, heading, lead, the projected form, the bottom line) on the left and
 * the benefits aside on the right. `title` is the page title in the breadcrumb and the h1.
 *
 *   <astex-auth-layout title="Вход" heading="Добре дошли" lead="…"> form … <p authBottom>…</p> </astex-auth-layout>
 */
@Component({
  selector: 'astex-auth-layout',
  imports: [CustomerShellComponent, PanelComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-customer-shell [title]="title()">
      <div class="layout">
        <astex-panel class="card">
          <div class="head">
            <span class="icon"><astex-icon name="user" [size]="25" /></span>
            <h2>{{ heading() }}</h2>
            @if (lead()) {
              <p>{{ lead() }}</p>
            }
          </div>
          <ng-content />
          <div class="bottom"><ng-content select="[authBottom]" /></div>
        </astex-panel>
        <aside class="benefits">
          <div>
            <h2>Всичко за вашия профил</h2>
            <ul>
              <li><astex-icon name="heart" [size]="24" />Запазвайте любими продукти</li>
              <li><astex-icon name="cart" [size]="24" />Проследявайте поръчките си</li>
              <li><astex-icon name="user" [size]="24" />Управлявайте данните си за доставка</li>
            </ul>
          </div>
          <img src="/images/office.png" alt="Модерно работно място" width="800" height="400" />
        </aside>
      </div>
    </astex-customer-shell>
  `,
  styles: `
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
      max-width: 880px;
      margin: 0 auto;
      overflow: hidden;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: 6px;
    }
    .card {
      padding: 32px;
      border: 0;
      border-radius: 0;
    }
    .head {
      margin-bottom: 24px;
    }
    .head h2 {
      margin: 12px 0 4px;
      font-size: 30px;
    }
    .head p {
      margin: 0;
      color: var(--muted);
    }
    .icon {
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      color: var(--accent);
      background: #f0edff;
      border-radius: 10px;
    }
    .bottom {
      padding-top: 20px;
      margin-top: 24px;
      font-size: 15px;
      color: var(--muted);
      text-align: center;
      border-top: 1px solid var(--line);
    }
    .bottom:empty {
      display: none;
    }
    .bottom ::ng-deep a {
      font-weight: 800;
      color: var(--accent);
    }
    .benefits {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      min-width: 0;
      color: #fff;
      background: #191826;
    }
    .benefits > div {
      padding: 40px;
    }
    .benefits h2 {
      margin: 0 0 24px;
      font-size: 32px;
      line-height: 1.1;
      color: #fff;
    }
    .benefits ul {
      display: grid;
      gap: 18px;
      padding: 0;
      margin: 0;
      list-style: none;
    }
    .benefits li {
      display: flex;
      align-items: center;
      gap: 14px;
      font-size: 16px;
    }
    .benefits li astex-icon {
      color: #c8f03c;
    }
    .benefits img {
      width: 100%;
      height: auto;
      max-height: 180px;
      object-fit: cover;
      opacity: 0.8;
    }
    @media (max-width: 650px) {
      .layout {
        grid-template-columns: 1fr;
      }
      .card {
        padding: 24px 20px;
      }
      .benefits > div {
        padding: 24px;
      }
      .benefits img {
        max-height: 150px;
      }
    }
  `,
})
export class AuthLayoutComponent {
  readonly title = input.required<string>();
  readonly heading = input.required<string>();
  readonly lead = input('');
}
