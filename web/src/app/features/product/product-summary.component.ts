import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductOptionsComponent } from './product-options.component';
import { ProductDetail } from './product.model';

/** Brand and code, the h1, the spec bullets, the options and the link to the spec table. */
@Component({
  selector: 'astex-product-summary',
  imports: [RouterLink, ProductOptionsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="product-brand">
      {{ product().brand?.name }} <span class="muted"> · Код: {{ product().sku }}</span>
    </div>
    <h1>{{ product().name }}</h1>
    @if (product().spec_lines.length) {
      <ul class="detail-specs">
        @for (line of product().spec_lines; track $index) {
          <li>{{ line }}</li>
        }
      </ul>
    }
    <astex-product-options
      [options]="product().option_groups"
      (selectionChange)="selectionChange.emit($event)"
    />
    <a class="detail-link" routerLink="." fragment="spec" queryParamsHandling="preserve"
      >Виж всички характеристики ↓</a
    >
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
      padding-top: 5px;
    }
    .product-brand {
      font-size: 12px;
      font-weight: 800;
      color: var(--muted);
      text-transform: uppercase;
      letter-spacing: 0.07em;
    }
    .muted {
      font-weight: 400;
      text-transform: none;
      letter-spacing: 0;
    }
    h1 {
      margin: 12px 0 20px;
      font-size: clamp(26px, 2.4vw, 36px);
      overflow-wrap: anywhere;
    }
    .detail-specs {
      display: grid;
      gap: 6px;
      padding-left: 20px;
      margin: 0 0 20px;
    }
    .detail-link {
      font-weight: 700;
      color: var(--accent);
      text-decoration: underline;
      text-underline-offset: 3px;
    }
  `,
})
export class ProductSummaryComponent {
  readonly product = input.required<ProductDetail>();
  /** Chosen choice ids in group order. */
  readonly selectionChange = output<number[]>();
}
