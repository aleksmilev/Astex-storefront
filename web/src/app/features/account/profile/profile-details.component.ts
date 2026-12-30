import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { toApiError } from '../../../core/api/api.service';
import { ToastService } from '../../../core/toast/toast.service';
import { SessionStore } from '../../../data/session.store';
import { applyServerErrors, firstInvalidElement } from '../../../shared/forms/server-errors';
import { bgEmail, requiredTrimmed } from '../../../shared/forms/validators';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { ControlDirective, FieldComponent } from '../../../shared/ui/field/field.component';
import { PanelComponent } from '../../../shared/ui/panel/panel.component';
import {
  linkPasswordControls,
  MSG_PASSWORD_IS_EMAIL,
  minPassword,
  sameAsPassword,
} from '../auth/auth-validators';
import { profileEik, profilePhone } from './profile-validators';
import { PROFILE_CONTENT_STYLES } from './profile.styles';

const SAVED = 'Промените са запазени.';
const SAVED_EMAIL = 'Промените са запазени. Потвърдете новия имейл.';

/** `/profil/danni`: contact and company details, and the separate password form. */
@Component({
  selector: 'astex-profile-details',
  imports: [ReactiveFormsModule, PanelComponent, FieldComponent, ControlDirective, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-panel class="profile-content">
      <h2>Лични данни</h2>
      <p class="muted">Променете информацията за контакт и доставка.</p>
      <form id="profile-form" [formGroup]="profile" (ngSubmit)="saveProfile()" novalidate>
        <div class="form-grid">
          <astex-field label="Име и фамилия">
            <input astexControl formControlName="name" type="text" autocomplete="name" required />
          </astex-field>
          <astex-field label="Имейл">
            <input
              astexControl
              formControlName="email"
              type="email"
              autocomplete="email"
              required
            />
          </astex-field>
          <astex-field label="Телефон">
            <input astexControl formControlName="phone" type="tel" autocomplete="tel" />
          </astex-field>
          <astex-field label="Град">
            <input astexControl formControlName="city" type="text" autocomplete="address-level2" />
          </astex-field>
          <astex-field class="full" label="Адрес за доставка">
            <input
              astexControl
              formControlName="address"
              type="text"
              autocomplete="street-address"
            />
          </astex-field>
        </div>
        <h3>Фирмени данни (по избор)</h3>
        <div class="form-grid">
          <astex-field label="Фирма">
            <input astexControl formControlName="company" type="text" autocomplete="organization" />
          </astex-field>
          <astex-field label="ЕИК">
            <input astexControl formControlName="eik" type="text" inputmode="numeric" />
          </astex-field>
        </div>
        @if (profileError()) {
          <p class="form-error" role="alert">{{ profileError() }}</p>
        }
        <div class="profile-form-actions">
          <button astexBtn type="submit" [disabled]="savingProfile()">Запази промените</button>
          <span id="profile-status" role="status" class="muted">{{ profileStatus() }}</span>
        </div>
      </form>
    </astex-panel>

    <astex-panel class="profile-content">
      <h2>Смяна на паролата</h2>
      <form id="password-form" [formGroup]="password" (ngSubmit)="savePassword()" novalidate>
        <div class="form-grid">
          <astex-field class="full" label="Текуща парола">
            <input
              astexControl
              formControlName="current_password"
              type="password"
              autocomplete="current-password"
              required
            />
          </astex-field>
          <astex-field label="Нова парола" hint="Поне 8 знака.">
            <input
              astexControl
              formControlName="password"
              type="password"
              autocomplete="new-password"
              required
            />
          </astex-field>
          <astex-field label="Повторете новата парола">
            <input
              astexControl
              formControlName="password_confirmation"
              type="password"
              autocomplete="new-password"
              required
            />
          </astex-field>
        </div>
        @if (passwordError()) {
          <p class="form-error" role="alert">{{ passwordError() }}</p>
        }
        <div class="profile-form-actions">
          <button astexBtn type="submit" [disabled]="savingPassword()">Смени паролата</button>
        </div>
      </form>
    </astex-panel>
  `,
  styles: PROFILE_CONTENT_STYLES,
})
export class ProfileDetailsComponent {
  private readonly session = inject(SessionStore);
  private readonly toast = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly me = this.session.customer;

  protected readonly savingProfile = signal(false);
  protected readonly profileStatus = signal('');
  protected readonly profileError = signal('');
  protected readonly savingPassword = signal(false);
  protected readonly passwordError = signal('');

  protected readonly profile = new FormGroup({
    name: new FormControl(this.me()?.name ?? '', {
      nonNullable: true,
      validators: [requiredTrimmed, Validators.maxLength(120)],
    }),
    email: new FormControl(this.me()?.email ?? '', {
      nonNullable: true,
      validators: [requiredTrimmed, bgEmail, Validators.maxLength(160)],
    }),
    phone: new FormControl(this.me()?.phone ?? '', {
      nonNullable: true,
      validators: [profilePhone],
    }),
    city: new FormControl(this.me()?.city ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(80)],
    }),
    address: new FormControl(this.me()?.address ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(200)],
    }),
    company: new FormControl(this.me()?.company ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(160)],
    }),
    eik: new FormControl(this.me()?.eik ?? '', { nonNullable: true, validators: [profileEik] }),
  });

  protected readonly password = new FormGroup({
    current_password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        minPassword,
        Validators.maxLength(200),
        (c) =>
          this.me() && String(c.value ?? '').toLowerCase() === this.me()!.email.toLowerCase()
            ? { message: MSG_PASSWORD_IS_EMAIL }
            : null,
      ],
    }),
    password_confirmation: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sameAsPassword('password')],
    }),
  });

  constructor() {
    linkPasswordControls(this.password, { password: 'password', confirm: 'password_confirmation' });
    this.profile.valueChanges.subscribe(() => this.profileStatus.set(''));
  }

  protected async saveProfile(): Promise<void> {
    if (this.savingProfile()) return;
    this.profileError.set('');
    this.profileStatus.set('');
    this.profile.markAllAsTouched();
    if (this.profile.invalid) {
      firstInvalidElement(this.host.nativeElement)?.focus();
      return;
    }
    const v = this.profile.getRawValue();
    const orNull = (s: string) => s.trim() || null;
    this.savingProfile.set(true);
    try {
      const { me, emailChanged } = await this.session.updateProfile({
        name: v.name.trim(),
        email: v.email.trim(),
        phone: orNull(v.phone),
        city: orNull(v.city),
        address: orNull(v.address),
        company: orNull(v.company),
        eik: orNull(v.eik)?.replace(/\s+/g, '') ?? null,
      });
      this.profile.patchValue(
        {
          name: me.name,
          email: me.email,
          phone: me.phone ?? '',
          city: me.city ?? '',
          address: me.address ?? '',
          company: me.company ?? '',
          eik: me.eik ?? '',
        },
        { emitEvent: false },
      );
      const text = emailChanged ? SAVED_EMAIL : SAVED;
      this.profileStatus.set(text);
      this.toast.show(text);
    } catch (e) {
      this.profileError.set(applyServerErrors(this.profile, toApiError(e)));
      firstInvalidElement(this.host.nativeElement)?.focus();
    } finally {
      this.savingProfile.set(false);
    }
  }

  protected async savePassword(): Promise<void> {
    if (this.savingPassword()) return;
    this.passwordError.set('');
    this.password.markAllAsTouched();
    if (this.password.invalid) {
      firstInvalidElement(this.host.nativeElement)?.focus();
      return;
    }
    this.savingPassword.set(true);
    try {
      await this.session.changePassword(this.password.getRawValue());
      this.password.reset({ current_password: '', password: '', password_confirmation: '' });
      this.toast.show('Паролата е сменена.');
    } catch (e) {
      this.passwordError.set(applyServerErrors(this.password, toApiError(e)));
      firstInvalidElement(this.host.nativeElement)?.focus();
    } finally {
      this.savingPassword.set(false);
    }
  }
}
