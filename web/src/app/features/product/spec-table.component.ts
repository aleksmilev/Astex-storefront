import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { buildSpecGroups } from './spec-groups';
import { ProductDetail } from './product.model';

/** `#spec` panel: "Технически характеристики" as grouped tables (spec lines as full-width rows). */
@Component({
  selector: 'astex-spec-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>Технически характеристики</h2>
    <div class="groups">
      @for (group of groups(); track group.title) {
        <div class="group">
          <h3>{{ group.title }}</h3>
          <table class="t">
            <tbody>
              @for (row of group.rows; track $index) {
                <tr>
                  @if (row.label !== null) {
                    <th scope="row">{{ row.label }}</th>
                    <td>{{ row.value }}</td>
                  } @else {
                    <td colspan="2">{{ row.value }}</td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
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
      margin: 0 0 16px;
    }
    h3 {
      margin: 0 0 8px;
      font-size: 17px;
    }
    .groups {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 24px;
    }
    .t {
      width: 100%;
      font-size: 15px;
      border-collapse: separate;
      border-spacing: 0;
      overflow: clip;
      background: #fff;
      border: 1px solid #dfe3ea;
      border-radius: 6px;
    }
    th,
    td {
      padding: 10px 12px;
      text-align: left;
      vertical-align: top;
      border-bottom: 1px solid #eef1f5;
    }
    th {
      width: 40%;
      font-weight: 700;
      color: #414d5f;
    }
    tr:last-child > * {
      border-bottom: 0;
    }
    @media (max-width: 760px) {
      :host {
        padding: 16px;
      }
      .groups {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
})
export class SpecTableComponent {
  readonly product = input.required<ProductDetail>();
  protected readonly groups = computed(() => buildSpecGroups(this.product()));
}
