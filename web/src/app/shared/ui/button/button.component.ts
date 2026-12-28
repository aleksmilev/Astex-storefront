import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'dark' | 'lime' | 'link';

/**
 * Demo `.btn` (prototype.css): `<button astexBtn>` / `<a astexBtn="secondary" routerLink="/x">`.
 * The attribute value picks the variant; empty means primary. 44 px minimum height for touch.
 */
@Component({
  selector: 'button[astexBtn], a[astexBtn]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-variant]': 'variantName()' },
  template: '<ng-content />',
  styles: `
    :host {
      display: inline-flex;
      justify-content: center;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      padding: 10px 18px;
      font-weight: 700;
      font-size: 15px;
      line-height: 1.2;
      text-align: center;
      color: #fff;
      background: var(--accent);
      border: 2px solid var(--accent);
      border-radius: 6px;
      text-decoration: none;
      cursor: pointer;
    }
    :host(:hover) {
      filter: brightness(0.94);
      text-decoration: none;
    }
    :host([data-variant='secondary']) {
      color: var(--accent);
      background: #fff;
    }
    :host([data-variant='dark']) {
      background: var(--ink);
      border-color: var(--ink);
    }
    :host([data-variant='lime']) {
      color: var(--ink);
      background: var(--lime);
      border-color: var(--lime);
      padding: 12px 18px;
    }
    :host([data-variant='link']) {
      min-height: 44px;
      padding-inline: 4px;
      color: var(--accent);
      background: none;
      border-color: transparent;
    }
    :host([data-variant='link']:hover) {
      filter: none;
      text-decoration: underline;
    }
    :host(:disabled),
    :host([aria-disabled='true']) {
      opacity: 0.5;
      cursor: not-allowed;
      pointer-events: none;
    }
  `,
})
export class ButtonComponent {
  readonly variant = input<ButtonVariant | ''>('', { alias: 'astexBtn' });

  protected variantName(): ButtonVariant {
    return this.variant() || 'primary';
  }
}
