import { FormControl, Validators } from '@angular/forms';
import { firstError } from './first-error';
import { bgEmail, bgPhone, requiredTrimmed } from './validators';

describe('firstError', () => {
  it('is empty for a valid control', () => {
    expect(firstError(new FormControl('x', Validators.required), 'Име')).toBe('');
    expect(firstError(null, 'Име')).toBe('');
  });

  it('maps validators to the demo Bulgarian messages', () => {
    expect(firstError(new FormControl('', Validators.required), 'Име')).toBe('Попълнете „Име“.');
    expect(firstError(new FormControl('abcdef', Validators.maxLength(3)), 'Име')).toBe(
      '„Име“ е твърде дълго.',
    );
    expect(firstError(new FormControl('a@b', bgEmail), 'Имейл')).toBe(
      'Въведете валиден имейл за „Имейл“.',
    );
    expect(firstError(new FormControl('abc', bgPhone), 'Телефон')).toBe(
      'Въведете валиден телефон за „Телефон“.',
    );
    expect(firstError(new FormControl('abc', Validators.pattern(/^\d+$/)), 'ЕИК')).toBe(
      'Въведете валидна стойност за „ЕИК“.',
    );
  });

  it('shows a server error as is', () => {
    const c = new FormControl('x');
    c.setErrors({ server: 'Имейлът вече е зает.' });
    expect(firstError(c, 'Имейл')).toBe('Имейлът вече е зает.');
  });

  it('validators follow the demo rules', () => {
    expect(bgEmail(new FormControl('a@b.c'))).toBeNull();
    expect(bgEmail(new FormControl(''))).toBeNull();
    expect(bgPhone(new FormControl('+359 2 000 00 00'))).toBeNull();
    expect(bgPhone(new FormControl('12'))).not.toBeNull();
    expect(requiredTrimmed(new FormControl('   '))).toEqual({ required: true });
  });
});
