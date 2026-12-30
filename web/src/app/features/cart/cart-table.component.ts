import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  viewChildren,
} from '@angular/core';
import { BasketStore } from '../../data/basket.store';
import { BasketLine } from '../../data/baskets.api';
import { CartRowComponent } from './cart-row.component';

/**
 * The cart table (demo `.customer-cart-table`): header row and one `astex-cart-row` per line, tracked by line id
 * so the DOM (and focus) survives price updates. Removing a row moves focus to the next row's «Премахни», else the
 * previous one's, else `lastRemoved` fires at once and the page focuses its heading after it re-renders.
 */
@Component({
  selector: 'astex-cart-table',
  imports: [CartRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <span>Продукт</span><span>Ед. цена</span><span>Количество</span><span>Общо</span>
    </div>
    @for (line of lines(); track line.id) {
      <astex-cart-row
        [line]="line"
        (remove)="onRemove(line)"
        (quantityChanged)="announcement.set('Количеството е променено на ' + $event + '.')"
      />
    }
    <p class="sr-only" role="status">{{ announcement() }}</p>
  `,
  styles: `
    :host {
      --cart-columns: minmax(0, 1fr) 100px 112px 105px;
      display: block;
      overflow: hidden;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: var(--radius);
    }
    .head {
      display: grid;
      grid-template-columns: var(--cart-columns);
      align-items: center;
      gap: 16px;
      padding: 15px 20px;
      font-size: 13px;
      font-weight: 700;
      color: var(--muted);
      background: #f8f9fc;
      border-bottom: 1px solid var(--line);
    }
    .head span:last-child {
      text-align: right;
    }
    @media (max-width: 1100px) {
      :host {
        --cart-columns: minmax(0, 1fr) 82px 95px 90px;
        --cart-gap: 10px;
        --cart-pad: 16px 12px;
      }
      .head {
        gap: 10px;
        padding: 15px 12px;
      }
    }
    @media (max-width: 650px) {
      .head {
        display: none;
      }
    }
  `,
})
export class CartTableComponent {
  private readonly basket = inject(BasketStore);
  private readonly injector = inject(Injector);

  readonly lines = input.required<readonly BasketLine[]>();
  /** The last row was removed and there is no row left to focus. */
  readonly lastRemoved = output<void>();

  private readonly rows = viewChildren(CartRowComponent);

  /** Polite live-region text for screen readers (new wording): the new quantity after a change. */
  protected readonly announcement = signal('');

  protected onRemove(line: BasketLine): void {
    const i = this.lines().findIndex((l) => l.id === line.id);
    const rows = this.rows();
    const target = rows[i + 1] ?? rows[i - 1] ?? null;
    // The store removes the line optimistically (synchronously); focus follows once the DOM has updated.
    void this.basket.remove('cart', line.id);
    if (target) {
      afterNextRender(() => target.focusRemove(), { injector: this.injector });
    } else {
      // This table is destroyed with the last row, so the page (which outlives it) schedules the focus.
      this.lastRemoved.emit();
    }
  }
}
