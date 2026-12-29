import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { VatModeService } from '../../core/vat-mode.service';

/** "Цени: без ДДС / с ДДС". Persists the choice in the `astex_vat` cookie; every price re-renders via signals. */
@Component({
  selector: 'astex-vat-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="label">Цени:</span>
    <div class="buttons">
      <button type="button" [attr.aria-pressed]="!vat.incVat()" (click)="vat.toggle(false)">
        без ДДС
      </button>
      <button type="button" [attr.aria-pressed]="vat.incVat()" (click)="vat.toggle(true)">
        с ДДС
      </button>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-left: auto;
      font-size: 13px;
      white-space: nowrap;
    }
    .label {
      color: #c5c6cf;
    }
    .buttons {
      display: flex;
      overflow: hidden;
      border: 1px solid #666478;
      border-radius: 6px;
    }
    button {
      min-height: 34px;
      padding: 0 10px;
      font-size: 13px;
      font-weight: 700;
      color: #fff;
      background: transparent;
      border: 0;
      cursor: pointer;
    }
    button[aria-pressed='true'] {
      color: #181626;
      background: #fff;
    }
    @media (max-width: 1100px) {
      :host {
        padding-block: 7px;
      }
    }
  `,
})
export class VatSwitchComponent {
  protected readonly vat = inject(VatModeService);
}
