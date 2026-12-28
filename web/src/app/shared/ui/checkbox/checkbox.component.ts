import {
  ChangeDetectionStrategy,
  booleanAttribute,
  Component,
  ElementRef,
  forwardRef,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * Checkbox with a projected label (e.g. terms with a link). Works with reactive forms:
 *   <astex-checkbox formControlName="terms">Приемам <a …>общите условия</a></astex-checkbox>
 * Show an error next to it yourself with `firstError(control, label)` when the control is touched.
 */
@Component({
  selector: 'astex-checkbox',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CheckboxComponent), multi: true },
  ],
  template: `
    <label>
      <input
        #box
        type="checkbox"
        [checked]="checked()"
        [disabled]="disabled()"
        [attr.aria-invalid]="invalid() ? 'true' : null"
        (change)="onChange($any($event.target).checked)"
        (blur)="onTouched()"
      />
      <span><ng-content /></span>
    </label>
  `,
  styles: `
    label {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      min-height: 44px;
      padding-block: 10px;
      font-size: 14px;
      cursor: pointer;
    }
    input {
      flex: none;
      width: 20px;
      height: 20px;
      margin: 1px 0 0;
      accent-color: var(--accent);
    }
    input[aria-invalid='true'] {
      outline: 2px solid var(--invalid);
    }
  `,
})
export class CheckboxComponent implements ControlValueAccessor {
  readonly invalid = input(false, { transform: booleanAttribute });

  private readonly box = viewChild<ElementRef<HTMLInputElement>>('box');
  protected readonly checked = signal(false);
  protected readonly disabled = signal(false);

  private onChangeFn: (v: boolean) => void = () => {};
  protected onTouched: () => void = () => {};

  protected onChange(value: boolean): void {
    this.checked.set(value);
    this.onChangeFn(value);
  }

  writeValue(value: unknown): void {
    this.checked.set(!!value);
    // Set the DOM property too: a click and a programmatic reset in the same tick would otherwise leave the box stale.
    const box = this.box();
    if (box) box.nativeElement.checked = !!value;
  }
  registerOnChange(fn: (v: boolean) => void): void {
    this.onChangeFn = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }
}
