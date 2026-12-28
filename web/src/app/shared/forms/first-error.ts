import { AbstractControl } from '@angular/forms';

/**
 * The first validation message of a control, in Bulgarian, using the demo patterns (cms-core.js `V`).
 * Server errors (422) can be attached with `control.setErrors({ server: 'message' })` and are shown as-is.
 * Returns '' when the control is valid.
 */
export function firstError(control: AbstractControl | null | undefined, label: string): string {
  const errors = control?.errors;
  if (!errors) return '';

  if (typeof errors['server'] === 'string') return errors['server'];
  if (errors['required']) return `Попълнете „${label}“.`;
  if (errors['maxlength']) return `„${label}“ е твърде дълго.`;
  if (errors['email']) return `Въведете валиден имейл за „${label}“.`;
  if (errors['phone']) return `Въведете валиден телефон за „${label}“.`;
  if (errors['date']) return `Въведете валидна дата за „${label}“.`;
  if (errors['minlength']) return `„${label}“ е твърде кратко.`;
  if (errors['pattern']) return `Въведете валидна стойност за „${label}“.`;
  if (typeof errors['message'] === 'string') return errors['message'];
  return `Невалидна стойност за „${label}“.`;
}
