import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { money } from '../../core/format/money';
import { VatModeService } from '../../core/vat-mode.service';
import { OptionGroup } from './product.model';

/** The first choice of every group: the default selection (it has no surcharge). */
export function defaultChoiceIds(groups: readonly OptionGroup[]): number[] {
  return groups.map((g) => g.choices[0]?.id).filter((id): id is number => id !== undefined);
}

/**
 * The configuration groups of a product: one fieldset per group, one toggle button per choice. The selection is
 * page state only (not in the URL); `selectionChange` emits the chosen choice ids in group order.
 */
@Component({
  selector: 'astex-product-options',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (group of options(); track group.id; let g = $index) {
      <fieldset class="configuration">
        <legend>{{ group.label }}</legend>
        @for (choice of group.choices; track choice.id) {
          <button
            type="button"
            [attr.aria-pressed]="selected()[g] === choice.id"
            (click)="choose(g, choice.id)"
          >
            {{ choice.label }}
            @if (choice.extra.ex_vat > 0) {
              <small>+{{ extra(choice.extra) }}</small>
            }
          </button>
        }
      </fieldset>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .configuration {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      padding: 0;
      margin: 0 0 18px;
      border: 0;
    }
    legend {
      width: 100%;
      margin-bottom: 8px;
      padding: 0;
      font-weight: 700;
    }
    button {
      min-height: 44px;
      padding: 8px 12px;
      font-weight: 700;
      color: var(--text);
      cursor: pointer;
      background: #fff;
      border: 1px solid #c2c8d4;
      border-radius: 5px;
    }
    button[aria-pressed='true'] {
      color: #302178;
      background: #f1edfc;
      border: 2px solid var(--accent);
    }
    small {
      font-weight: 500;
      color: #414d5f;
    }
  `,
})
export class ProductOptionsComponent {
  private readonly vat = inject(VatModeService);

  readonly options = input<OptionGroup[]>([]);
  readonly selectionChange = output<number[]>();

  /** Chosen choice id per group; starts at the first choice and starts over when the options change. */
  readonly selected = linkedSignal(() => defaultChoiceIds(this.options()));

  protected extra(price: { ex_vat: number; inc_vat: number }): string {
    return money(this.vat.display(price));
  }

  choose(groupIndex: number, choiceId: number): void {
    const next = [...this.selected()];
    next[groupIndex] = choiceId;
    this.selected.set(next);
    this.selectionChange.emit(next);
  }
}
