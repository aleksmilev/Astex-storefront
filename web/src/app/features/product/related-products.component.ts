import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Card } from '../../data/baskets.api';
import { ProductGridComponent } from '../../shared/product/product-grid.component';

/** `#more`: "Подходящи допълнения", the API's related cards (not rendered when there are none). */
@Component({
  selector: 'astex-related-products',
  imports: [ProductGridComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (related().length) {
      <section id="more">
        <h2>Подходящи допълнения</h2>
        <astex-product-grid [cards]="related()" />
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    section {
      margin-top: 32px;
      scroll-margin-top: 16px;
    }
    h2 {
      margin: 0 0 16px;
    }
  `,
})
export class RelatedProductsComponent {
  readonly related = input<Card[]>([]);
}
