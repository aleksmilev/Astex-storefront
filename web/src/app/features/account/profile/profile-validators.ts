import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const MSG_PHONE = 'Въведете валиден телефон.';
export const MSG_EIK = 'ЕИК трябва да съдържа 9 или 13 цифри.';

/** Optional phone: 6-20 of digits, space, plus, minus, parentheses (same pattern as the API `BgPhone` rule). */
export const profilePhone: ValidatorFn = (c: AbstractControl): ValidationErrors | null => {
  const v = String(c.value ?? '').trim();
  return !v || /^[0-9 +\-()]{6,20}$/.test(v) ? null : { message: MSG_PHONE };
};

/** Optional ЕИК: spaces are ignored, then 9 or 13 digits. */
export const profileEik: ValidatorFn = (c: AbstractControl): ValidationErrors | null => {
  const v = String(c.value ?? '').replace(/\s+/g, '');
  return !v || /^(\d{9}|\d{13})$/.test(v) ? null : { message: MSG_EIK };
};
