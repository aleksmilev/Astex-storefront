import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Demo email rule (cms-core.js `V.email`): angular's `Validators.email` accepts "a@b", this one needs a dot. */
export const bgEmail: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  !c.value || /^\S+@\S+\.\S+$/.test(String(c.value).trim()) ? null : { email: true };

/** Demo phone rule: 6-20 of digits, space, plus, minus, parentheses. */
export const bgPhone: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  !c.value || /^[0-9 +\-()]{6,20}$/.test(String(c.value).trim()) ? null : { phone: true };

/** Required, but whitespace-only counts as empty (the demo trims before validating). */
export const requiredTrimmed: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  String(c.value ?? '').trim() ? null : { required: true };
