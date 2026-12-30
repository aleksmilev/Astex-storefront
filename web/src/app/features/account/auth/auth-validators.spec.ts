import { FormControl, FormGroup } from '@angular/forms';
import {
  linkPasswordControls,
  minPassword,
  passwordNotEmail,
  sameAsPassword,
} from './auth-validators';

function form() {
  const f = new FormGroup({
    email: new FormControl('a@b.bg'),
    password: new FormControl('', [minPassword, passwordNotEmail('email')]),
    confirm: new FormControl('', [sameAsPassword('password')]),
  });
  linkPasswordControls(f, { password: 'password', confirm: 'confirm', email: 'email' });
  return f;
}

describe('auth validators', () => {
  it('sets «Паролите не съвпадат.» on the confirm control', () => {
    const f = form();
    f.patchValue({ password: 'abcdefgh', confirm: 'abcdefgx' });
    expect(f.controls.confirm.errors).toEqual({ message: 'Паролите не съвпадат.' });
  });

  it('clears the mismatch when the password changes to match', () => {
    const f = form();
    f.patchValue({ password: 'abcdefgh', confirm: 'abcdefgx' });
    f.controls.password.setValue('abcdefgx');
    expect(f.controls.confirm.errors).toBeNull();
  });

  it('requires at least 8 characters but leaves empty to required', () => {
    const f = form();
    f.controls.password.setValue('short');
    expect(f.controls.password.errors?.['message']).toBe('Паролата трябва да е поне 8 знака.');
    f.controls.password.setValue('');
    expect(f.controls.password.errors).toBeNull();
  });

  it('rejects a password equal to the email, case-insensitively', () => {
    const f = form();
    f.patchValue({ email: 'Long.Name@x.bg', password: 'long.name@x.bg' });
    expect(f.controls.password.errors?.['message']).toBe('Паролата не може да съвпада с имейла.');
  });
});
