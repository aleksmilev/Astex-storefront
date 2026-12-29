import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Card } from '../../../data/baskets.api';
import { ContentStore } from '../../../data/content.store';
import { ProductGridComponent } from '../../../shared/product/product-grid.component';
import { SectionHeadComponent } from './section-head.component';

/** A titled product grid with a "see all" link. Used for the top products (`home.top`) and promotions (`home.promo`). */
@Component({
  selector: 'astex-products-section',
  imports: [RouterLink, SectionHeadComponent, ProductGridComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'container', '[attr.data-cms-group]': 'group()' },
  template: `
    <astex-section-head [title]="content.text(group() + '.title')()">
      <a class="more" [routerLink]="path()">{{ content.text(group() + '.link')() }}</a>
    </astex-section-head>
    <astex-product-grid [cards]="cards()" [home]="true" />
  `,
  styles: `
    :host {
      display: block;
      padding-top: 48px;
    }
    .more {
      padding-bottom: 10px;
      font-size: 15px;
      font-weight: 700;
      color: var(--accent);
    }
  `,
})
export class ProductsSectionComponent {
  protected readonly content = inject(ContentStore);
  /** `home.top` or `home.promo`: the content group whose `.title` and `.link` texts are shown. */
  readonly group = input.required<string>();
  readonly path = input.required<string>();
  readonly cards = input.required<Card[]>();
}
