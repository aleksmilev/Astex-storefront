import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { moneyCents, vatLabel } from '../../../core/format/money';
import { VatModeService, VatPrice } from '../../../core/vat-mode.service';

export type PriceSize = 'card' | 'buy' | 'row';

/**
 * A price in the visitor's VAT mode: main amount, struck-out old price, "без ДДС"/"с ДДС" label and the
 * opposite-mode line ("с ДДС: X"). Amounts come from the API as `{ex_vat, inc_vat}` (never computed here).
 */
@Component({
  selector: 'astex-price',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-size]': 'size()' },
  template: `
    <span class="main">
      <span class="price num">{{ main() }}</span>
      @if (oldText(); as old) {
        {{ ' ' }}<s class="old-price muted">{{ old }}</s>
      }
      {{ ' ' }}<span class="muted vat-label">{{ label() }}</span>
    </span>
    @if (showAlt()) {
      {{ ' '
      }}<span class="muted alt num"
        >{{ altLabel() }}: {{ alt() }}{{ perUnit() ? ' за брой' : '' }}</span
      >
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .main {
      display: block;
    }
    .price {
      font-family: var(--font-condensed);
      font-weight: 800;
      font-size: 25px;
      line-height: 1.1;
      color: var(--ink);
    }
    :host([data-size='buy']) .price {
      font-size: 40px;
    }
    :host([data-size='row']) .price {
      font-size: 20px;
    }
    .muted {
      font-size: 14px;
    }
    .old-price {
      font-size: 14px;
      text-decoration: line-through;
    }
    .alt {
      display: block;
    }
  `,
})
export class PriceComponent {
  private readonly vat = inject(VatModeService);

  readonly price = input.required<VatPrice>();
  readonly old = input<VatPrice | null>(null);
  readonly size = input<PriceSize>('card');
  readonly showAlt = input(true);
  /** Adds " за брой" to the alternative line (buy box). */
  readonly perUnit = input(false);

  protected readonly main = computed(() => moneyCents(this.vat.display(this.price())));
  protected readonly alt = computed(() => moneyCents(this.vat.alt(this.price())));
  protected readonly oldText = computed(() => {
    const old = this.old();
    return old ? moneyCents(this.vat.display(old)) : '';
  });
  protected readonly label = computed(() => vatLabel(this.vat.incVat()));
  /** Label of the opposite mode. */
  protected readonly altLabel = computed(() => vatLabel(!this.vat.incVat()));
}
