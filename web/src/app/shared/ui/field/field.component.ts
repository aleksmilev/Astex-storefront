import {
  ChangeDetectionStrategy,
  Component,
  AfterViewInit,
  booleanAttribute,
  Directive,
  ElementRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { NgControl } from '@angular/forms';
import { firstError } from '../../forms/first-error';

let nextId = 0;

/**
 * Label + control + hint + error, like the demo `.field`:
 *
 *   <astex-field label="Имейл"><input astexControl type="email" formControlName="email" /></astex-field>
 *
 * The error appears only once the control is touched or dirty (the demo only flags non-empty invalid inputs).
 */
@Component({
  selector: 'astex-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.invalid]': 'error() !== ""' },
  template: `
    <label [attr.for]="controlId">
      {{ label() }}
      @if (optional()) {
        <span class="optional">(по избор)</span>
      }
    </label>
    <ng-content />
    @if (hint()) {
      <small class="hint" [id]="hintId">{{ hint() }}</small>
    }
    @if (error()) {
      <small class="error" role="alert" [id]="errorId">{{ error() }}</small>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-weight: 600;
      font-size: 14px;
    }
    .optional {
      margin-left: 0.3em;
      font-weight: 400;
      color: var(--muted);
    }
    .hint {
      font-weight: 400;
      color: var(--muted);
    }
    .error {
      font-weight: 600;
      color: var(--danger);
    }
  `,
})
export class FieldComponent {
  readonly label = input.required<string>();
  readonly optional = input(false, { transform: booleanAttribute });
  readonly hint = input('');
  /** The name used in error messages when the label carries extra text, e.g. «Какво ви е необходимо? (по избор)». */
  readonly errorLabel = input('');

  readonly controlId = `astex-field-${nextId++}`;
  readonly hintId = `${this.controlId}-hint`;
  readonly errorId = `${this.controlId}-error`;

  private readonly control = signal<NgControl | null>(null);
  /** Bumped on every control event, so the OnPush view re-reads touched/dirty/errors. */
  private readonly tick = signal(0);

  readonly error = computed(() => {
    this.tick();
    const control = this.control()?.control;
    return control && control.invalid && (control.touched || control.dirty)
      ? firstError(control, this.errorLabel() || this.label())
      : '';
  });

  /** Called by `astexControl`. */
  register(ngControl: NgControl | null): void {
    this.control.set(ngControl);
    ngControl?.control?.events.subscribe(() => this.tick.update((n) => n + 1));
    this.tick.update((n) => n + 1);
  }
}

/** Marks a native input/textarea/select inside `astex-field`: links label, hint and error with ids and aria. */
@Directive({
  selector: 'input[astexControl], textarea[astexControl], select[astexControl]',
  host: {
    class: 'astex-control',
    '[id]': 'field?.controlId',
    '[attr.aria-invalid]': 'field?.error() ? "true" : null',
    '[attr.aria-describedby]': 'describedBy()',
  },
})
export class ControlDirective implements AfterViewInit {
  protected readonly field = inject(FieldComponent, { optional: true });
  private readonly ngControl = inject(NgControl, { optional: true, self: true });
  readonly el = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly describedBy = computed(() => {
    const f = this.field;
    if (!f) return null;
    return [f.hint() ? f.hintId : '', f.error() ? f.errorId : ''].filter(Boolean).join(' ') || null;
  });

  /** The form control is bound by FormControlDirective/FormControlName, which may run after this directive's constructor. */
  ngAfterViewInit(): void {
    this.field?.register(this.ngControl);
  }
}
