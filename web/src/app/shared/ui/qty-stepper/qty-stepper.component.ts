import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

/**
 * − / value / + quantity control (demo `.qty`).
 * - `removeAtMin` (mini cart, quote popover): "−" at the minimum emits `remove`.
 * - otherwise (cart page): "−" is disabled at the minimum.
 * After a press the focus stays on the same button even if the parent re-renders around it.
 */
@Component({
  selector: 'astex-qty-stepper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.compact]': 'compact()' },
  template: `
    <button
      #minus
      type="button"
      aria-label="Намали количеството"
      [disabled]="!removeAtMin() && value() <= min()"
      (click)="decrease()"
    >
      −
    </button>
    <strong class="num" aria-live="polite">{{ value() }}</strong>
    <button
      #plus
      type="button"
      aria-label="Увеличи количеството"
      [disabled]="value() >= max()"
      (click)="increase()"
    >
      +
    </button>
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    button {
      min-width: 36px;
      min-height: 36px;
      padding: 0;
      font-size: 16px;
      color: var(--text);
      background: #f3f5f8;
      border: 1px solid var(--line);
      border-radius: 4px;
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    strong {
      min-width: 1.5em;
      text-align: center;
    }
    :host(.compact) {
      gap: 5px;
    }
    :host(.compact) button {
      min-width: 28px;
      min-height: 28px;
      font-size: 15px;
      border-radius: 5px;
    }
  `,
})
export class QtyStepperComponent {
  readonly value = input.required<number>();
  readonly min = input(1);
  readonly max = input(999);
  readonly removeAtMin = input(false, { transform: booleanAttribute });
  readonly compact = input(false, { transform: booleanAttribute });

  readonly quantityChange = output<number>();
  readonly remove = output<void>();

  private readonly minus = viewChild.required<ElementRef<HTMLButtonElement>>('minus');
  private readonly plus = viewChild.required<ElementRef<HTMLButtonElement>>('plus');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected decrease(): void {
    if (this.value() <= this.min()) {
      if (this.removeAtMin()) this.remove.emit();
      return;
    }
    this.quantityChange.emit(this.value() - 1);
    this.keepFocus(this.minus().nativeElement);
  }

  protected increase(): void {
    if (this.value() >= this.max()) return;
    this.quantityChange.emit(this.value() + 1);
    this.keepFocus(this.plus().nativeElement);
  }

  /** Re-focus the pressed button after the parent re-rendered, unless focus moved on or the button got disabled. */
  private keepFocus(button: HTMLButtonElement): void {
    afterNextRender(
      () => {
        const doc = this.host.nativeElement.ownerDocument;
        if (doc.activeElement && doc.activeElement !== doc.body) return;
        (button.disabled ? this.plus().nativeElement : button).focus();
      },
      { injector: this.injector },
    );
  }

  private readonly injector = inject(Injector);
}
