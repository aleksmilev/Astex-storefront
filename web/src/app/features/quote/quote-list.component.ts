import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { plural } from '../../core/format/plural';
import { BasketStore } from '../../data/basket.store';
import { BasketItemRowComponent } from '../../shared/basket/basket-item-row.component';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { PanelComponent } from '../../shared/ui/panel/panel.component';

/**
 * The quote list panel (demo `itemRows` for the quote): «{n} продукт/а» and one row per line, or the empty panel.
 * The rows are the shared basket rows; they are tracked by line id so the buttons keep focus while the store
 * updates quantities. Prices follow the VAT switch, packs say «По оферта», unavailable products only offer «×».
 */
@Component({
  selector: 'astex-quote-list',
  imports: [RouterLink, PanelComponent, ButtonComponent, BasketItemRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (lines().length > 0) {
      <astex-panel>
        <h2>{{ heading() }}</h2>
        @for (line of lines(); track line.id) {
          <astex-basket-item-row [line]="line" kind="quote" />
        }
      </astex-panel>
    } @else {
      <astex-panel class="empty">
        <h2>Списъкът е празен</h2>
        <p>Добавете продукти или опишете какво ви е необходимо.</p>
        <a astexBtn="secondary" routerLink="/katalog">Към каталога</a>
      </astex-panel>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    h2 {
      margin: 0 0 8px;
      font-size: 28px;
    }
    .empty p {
      margin: 0 0 16px;
    }
  `,
})
export class QuoteListComponent {
  private readonly basket = inject(BasketStore);

  protected readonly lines = this.basket.quoteLines;
  protected readonly heading = computed(() =>
    plural(this.basket.quote().totals.count, 'продукт', 'продукта'),
  );
}
