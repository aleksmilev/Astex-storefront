import { AbstractControl, FormGroup } from '@angular/forms';
import { ApiError } from '../../core/api/api.service';

/**
 * Puts the server's 422 messages on the matching controls (shown by `astex-field`) and marks them touched.
 * Returns the text for a form-level `role="alert"` line: the first message of a field the form has no control
 * for, or the message of any other failure (429 «Твърде много опити…», network error). Empty when every
 * error landed on a control.
 */
export function applyServerErrors(form: FormGroup, error: ApiError): string {
  if (error.status !== 422 || !error.errors) {
    return error.message;
  }

  let rest = '';
  for (const [key, messages] of Object.entries(error.errors)) {
    const control = form.get(key);
    if (control && messages[0]) {
      control.setErrors({ server: messages[0] });
      control.markAsTouched();
    } else {
      rest ||= messages[0] ?? error.message;
    }
  }
  return rest;
}

/** The first control marked invalid in the DOM, for focusing after a failed submit. */
export function firstInvalidElement(root: HTMLElement): HTMLElement | null {
  return root.querySelector<HTMLElement>('[aria-invalid="true"]');
}

/** True when any control of the group is invalid (used to decide whether to stop a submit). */
export function hasInvalid(form: AbstractControl): boolean {
  return form.invalid;
}
