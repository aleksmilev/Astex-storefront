import { AbstractControl, FormGroup, ValidationErrors, ValidatorFn } from '@angular/forms';

export const PASSWORD_MIN = 8;
export const MSG_PASSWORD_SHORT = 'Паролата трябва да е поне 8 знака.';
export const MSG_PASSWORD_IS_EMAIL = 'Паролата не може да съвпада с имейла.';
export const MSG_PASSWORD_MISMATCH = 'Паролите не съвпадат.';

/** At least 8 characters (general plan §9.18). An empty value is left to `required`. */
export const minPassword: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  !c.value || String(c.value).length >= PASSWORD_MIN ? null : { message: MSG_PASSWORD_SHORT };

/** The password must not equal the form's email control (case-insensitive). */
export const passwordNotEmail =
  (emailControl: string): ValidatorFn =>
  (c: AbstractControl): ValidationErrors | null => {
    const email = String(c.parent?.get(emailControl)?.value ?? '')
      .trim()
      .toLowerCase();
    return email && String(c.value ?? '').toLowerCase() === email
      ? { message: MSG_PASSWORD_IS_EMAIL }
      : null;
  };

/** The confirmation must equal the sibling password control. Shown as «Паролите не съвпадат.» on the confirm field. */
export const sameAsPassword =
  (passwordControl: string): ValidatorFn =>
  (c: AbstractControl): ValidationErrors | null => {
    const password = c.parent?.get(passwordControl)?.value ?? '';
    return !c.value || c.value === password ? null : { message: MSG_PASSWORD_MISMATCH };
  };

/**
 * Re-runs the confirm validator when the password changes, so the mismatch error clears as soon as either field
 * changes (demo: `setCustomValidity('')`), and the password-vs-email check when the email changes.
 */
export function linkPasswordControls(
  form: FormGroup,
  opts: { password: string; confirm: string; email?: string },
): void {
  const password = form.get(opts.password)!;
  const confirm = form.get(opts.confirm)!;
  password.valueChanges.subscribe(() => confirm.updateValueAndValidity({ emitEvent: false }));
  if (opts.email) {
    form
      .get(opts.email)
      ?.valueChanges.subscribe(() => password.updateValueAndValidity({ emitEvent: false }));
  }
}
