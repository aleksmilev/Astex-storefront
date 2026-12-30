import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toApiError } from '../../../core/api/api.service';
import { safeNext } from '../../../core/auth/safe-next';
import { ToastService } from '../../../core/toast/toast.service';
import { SessionStore } from '../../../data/session.store';
import { applyServerErrors, firstInvalidElement } from '../../../shared/forms/server-errors';
import { bgEmail, requiredTrimmed } from '../../../shared/forms/validators';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { ControlDirective, FieldComponent } from '../../../shared/ui/field/field.component';
import {
  linkPasswordControls,
  minPassword,
  passwordNotEmail,
  sameAsPassword,
} from './auth-validators';
import { AUTH_FORM_STYLES } from './auth-form.styles';
import { AuthLayoutComponent } from './auth-layout.component';

const DUPLICATE_EMAIL = 'Вече има профил с този имейл. Влезте или възстановете паролата си.';

/** `/registratsia`: four fields, as in the demo. On success: toast «Профилът е създаден.» and on to `next` or `/profil`. */
@Component({
  selector: 'astex-register-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    AuthLayoutComponent,
    FieldComponent,
    ControlDirective,
    ButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-auth-layout
      title="Регистрация"
      heading="Създайте своя профил"
      lead="Регистрирайте се с имейл и парола."
    >
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="form-grid">
          <astex-field label="Име и фамилия">
            <input
              astexControl
              formControlName="name"
              type="text"
              autocomplete="name"
              maxlength="120"
              placeholder="Иван Иванов"
              required
            />
          </astex-field>
          <div>
            <astex-field label="Имейл">
              <input
                astexControl
                formControlName="email"
                type="email"
                autocomplete="email"
                maxlength="160"
                placeholder="name@example.com"
                required
              />
            </astex-field>
            @if (duplicateEmail()) {
              <p class="help">
                <a routerLink="/vhod" [queryParams]="nextParams()">Вход</a> ·
                <a routerLink="/zabravena-parola">Забравена парола?</a>
              </p>
            }
          </div>
          <astex-field label="Парола">
            <input
              astexControl
              formControlName="password"
              type="password"
              autocomplete="new-password"
              placeholder="Въведете парола"
              required
            />
          </astex-field>
          <astex-field label="Повторете паролата">
            <input
              astexControl
              formControlName="password_confirmation"
              type="password"
              autocomplete="new-password"
              placeholder="Повторете паролата"
              required
            />
          </astex-field>
        </div>
        @if (formError()) {
          <p class="form-error" role="alert">{{ formError() }}</p>
        }
        <button astexBtn type="submit" [disabled]="busy()">
          {{ busy() ? 'Създаване…' : 'Създай профил' }}
        </button>
        <p class="note">
          С регистрацията приемате
          <a routerLink="/info/poveritelnost">политиката за поверителност</a>.
        </p>
      </form>
      <p authBottom>
        Вече имате профил? <a routerLink="/vhod" [queryParams]="nextParams()">Вход</a>
      </p>
    </astex-auth-layout>
  `,
  styles: AUTH_FORM_STYLES,
})
export class RegisterPage {
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly busy = signal(false);
  protected readonly formError = signal('');
  protected readonly duplicateEmail = signal(false);

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [requiredTrimmed, Validators.maxLength(120)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [requiredTrimmed, bgEmail, Validators.maxLength(160)],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        minPassword,
        Validators.maxLength(200),
        passwordNotEmail('email'),
      ],
    }),
    password_confirmation: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sameAsPassword('password')],
    }),
  });

  constructor() {
    linkPasswordControls(this.form, {
      password: 'password',
      confirm: 'password_confirmation',
      email: 'email',
    });
    this.form.controls.email.valueChanges.subscribe(() => this.duplicateEmail.set(false));
  }

  private get next(): string | null {
    return this.route.snapshot.queryParamMap.get('next');
  }

  protected nextParams(): { next: string } | null {
    return this.next ? { next: this.next } : null;
  }

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    this.formError.set('');
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      firstInvalidElement(this.host.nativeElement)?.focus();
      return;
    }
    const v = this.form.getRawValue();
    this.busy.set(true);
    try {
      await this.session.register({ ...v, name: v.name.trim(), email: v.email.trim() });
      this.toast.show('Профилът е създаден.');
      await this.router.navigateByUrl(safeNext(this.next));
    } catch (e) {
      const error = toApiError(e);
      this.formError.set(applyServerErrors(this.form, error));
      this.duplicateEmail.set(error.errors?.['email']?.[0] === DUPLICATE_EMAIL);
      firstInvalidElement(this.host.nativeElement)?.focus();
    } finally {
      this.busy.set(false);
    }
  }
}
