import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WARRANTY_UNKNOWN } from './spec-groups';

/** `#ship` panel: delivery time by availability, the warranty and links to the two info pages. */
@Component({
  selector: 'astex-product-delivery',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>Доставка и гаранция</h2>
    <p>
      {{
        inStock()
          ? 'Срок за доставка на налични артикули: 1–3 работни дни.'
          : 'Срокът за доставка се уточнява при запитване.'
      }}
    </p>
    <p>Гаранция / срок: {{ warranty() || unknown }}.</p>
    <p>
      <a class="detail-link" routerLink="/info/dostavka-i-plashtane">Доставка и плащане</a> ·
      <a class="detail-link" routerLink="/info/garantsia-i-servis">Гаранция и сервиз</a>
    </p>
  `,
  styles: `
    :host {
      display: block;
      padding: 24px;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: var(--radius);
    }
    h2 {
      margin: 0 0 12px;
    }
    p {
      margin: 0 0 12px;
    }
    p:last-child {
      margin-bottom: 0;
    }
    .detail-link {
      font-weight: 700;
      color: var(--accent);
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    @media (max-width: 760px) {
      :host {
        padding: 16px;
      }
    }
  `,
})
export class ProductDeliveryComponent {
  readonly inStock = input(false);
  readonly warranty = input<string | null>(null);
  protected readonly unknown = WARRANTY_UNKNOWN;
}
