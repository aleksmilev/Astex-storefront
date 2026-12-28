import { ChangeDetectionStrategy, Component, booleanAttribute, input, output } from '@angular/core';

export type ChipTone = 'accent' | 'success' | 'warning' | 'muted' | 'lime';

/**
 * Two uses:
 * - removable filter chip (`removable`): "Dell ×", a button with aria-label "Премахни филтър Dell", emits `remove`;
 * - status chip (`tone`): a plain coloured label such as "В наличност".
 */
@Component({
  selector: 'astex-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-tone]': 'tone()', '[attr.data-removable]': 'removable() ? "" : null' },
  template: `
    @if (removable()) {
      <button
        type="button"
        [attr.aria-label]="'Премахни филтър ' + value()"
        (click)="remove.emit()"
      >
        {{ value() }} ×
      </button>
    } @else {
      <span class="label">{{ value() }}</span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      --chip-fg: var(--accent);
      --chip-bg: var(--tint-1);
    }
    :host([data-tone='success']) {
      --chip-fg: var(--success);
      --chip-bg: color-mix(in srgb, var(--success) 12%, #fff);
    }
    :host([data-tone='warning']) {
      --chip-fg: var(--warning);
      --chip-bg: color-mix(in srgb, var(--warning) 12%, #fff);
    }
    :host([data-tone='muted']) {
      --chip-fg: var(--muted);
      --chip-bg: var(--notice-bg);
    }
    :host([data-tone='lime']) {
      --chip-fg: var(--ink);
      --chip-bg: var(--lime);
    }
    button,
    .label {
      display: inline-flex;
      align-items: center;
      color: var(--chip-fg);
      background: var(--chip-bg);
      border-radius: var(--radius-sm);
    }
    button {
      min-height: 38px;
      padding: 8px 12px;
      border: 1px solid #c5ccd8;
      cursor: pointer;
    }
    .label {
      padding: 3px 9px;
      font-size: 13px;
      font-weight: 700;
    }
  `,
})
export class ChipComponent {
  readonly value = input.required<string>();
  readonly removable = input(false, { transform: booleanAttribute });
  readonly tone = input<ChipTone>('accent');
  readonly remove = output<void>();
}
