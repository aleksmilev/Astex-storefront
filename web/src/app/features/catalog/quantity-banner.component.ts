import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** The B2B hint between the toolbar and the grid (the static demo's lime strip). */
@Component({
  selector: 'astex-quantity-banner',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="text"
      ><strong>Нужни са ви 5 или повече бройки от един модел?</strong> Добавете ги в запитването и
      ще получите цена за количество.</span
    >
    <a routerLink="/info/kak-rabotim">Как работим с фирми</a>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px 24px;
      padding: 16px 20px;
      color: var(--ink);
      background: #f0fbd0;
      border-radius: var(--radius);
    }
    .text {
      flex: 1 1 380px;
      min-width: 0;
      font-size: 15px;
    }
    a {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      padding: 0 18px;
      color: #fff;
      background: var(--ink);
      border-radius: var(--radius);
      font-size: 15px;
      font-weight: 700;
    }
    a:hover {
      text-decoration: none;
      filter: brightness(1.2);
    }
  `,
})
export class QuantityBannerComponent {}
