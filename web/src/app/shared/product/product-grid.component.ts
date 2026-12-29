import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Card } from '../../data/baskets.api';
import { ProductCardComponent } from './product-card.component';

/**
 * A responsive grid of product cards: `repeat(auto-fit, minmax(260px, 1fr))`, 2 columns on the home page
 * (`[home]="true"`) at ≤ 760 px and 1 column at ≤ 400 px. An empty list shows "Няма намерени продукти";
 * content projected into the grid is shown under that message (e.g. a "reset filters" button).
 *
 * `<astex-product-grid [cards]="cards">` / `<astex-product-grid [cards]="[]"><button …/></astex-product-grid>`
 */
@Component({
  selector: 'astex-product-grid',
  imports: [ProductCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.home]': 'home()', '[class.is-empty]': '!cards().length' },
  template: `
    @for (card of cards(); track card.id) {
      <astex-product-card [card]="card" />
    } @empty {
      <div class="empty">
        <h2>Няма намерени продукти</h2>
        <p>Променете филтрите или потърсете друг продукт.</p>
        <ng-content />
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr));
      gap: 20px;
    }
    :host(.is-empty) {
      display: block;
    }
    .empty {
      padding: 50px 20px;
      text-align: center;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: 6px;
    }
    .empty p {
      margin: 0 0 12px;
      color: var(--muted);
    }
    @media (max-width: 760px) {
      :host(.home) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }
    }
    @media (max-width: 400px) {
      :host(.home) {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class ProductGridComponent {
  readonly cards = input.required<Card[]>();
  /** The home page variant: 2 columns on phones. */
  readonly home = input(false);
}
