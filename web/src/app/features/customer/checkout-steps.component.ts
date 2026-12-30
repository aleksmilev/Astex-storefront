import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The order steps (demo `.customer-steps`): 1 Количка, 2 Данни за доставка, 3 Потвърждение. */
@Component({
  selector: 'astex-checkout-steps',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="customer-steps" aria-label="Стъпки на поръчката">
      @for (step of steps; track step.n) {
        <span
          [class.current]="step.n === current()"
          [attr.aria-current]="step.n === current() ? 'step' : null"
        >
          <b>{{ step.n }}</b> {{ step.label }}
        </span>
      }
    </nav>
  `,
  styles: `
    :host {
      display: block;
    }
    nav {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      margin: 0 0 24px;
      color: var(--muted);
    }
    span {
      display: flex;
      align-items: center;
      gap: 9px;
      font-weight: 600;
      white-space: nowrap;
    }
    span:not(:last-child)::after {
      content: '';
      width: 35px;
      height: 1px;
      margin-left: 5px;
      background: var(--line);
    }
    b {
      display: grid;
      place-items: center;
      flex: none;
      width: 30px;
      height: 30px;
      font-size: 14px;
      color: var(--muted);
      background: #e6e9ef;
      border-radius: 50%;
    }
    .current {
      font-weight: 800;
      color: var(--accent);
    }
    .current b {
      color: #fff;
      background: var(--accent);
    }
    @media (max-width: 650px) {
      nav {
        gap: 8px;
      }
      span {
        gap: 5px;
        font-size: 13px;
        white-space: normal;
      }
      span:not(:last-child)::after {
        display: none;
      }
      b {
        width: 24px;
        height: 24px;
      }
    }
  `,
})
export class CheckoutStepsComponent {
  /** The current step: 1 cart, 2 delivery details, 3 confirmation. */
  readonly current = input.required<1 | 2 | 3>();

  protected readonly steps = [
    { n: 1, label: 'Количка' },
    { n: 2, label: 'Данни за доставка' },
    { n: 3, label: 'Потвърждение' },
  ] as const;
}
