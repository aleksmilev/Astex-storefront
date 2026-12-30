import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toApiError } from '../../../core/api/api.service';
import { ToastService } from '../../../core/toast/toast.service';
import { SessionStore } from '../../../data/session.store';
import { applyServerErrors, firstInvalidElement } from '../../../shared/forms/server-errors';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { ControlDirective, FieldComponent } from '../../../shared/ui/field/field.component';
import { linkPasswordControls, minPassword, sameAsPassword } from './auth-validators';
import { AUTH_FORM_STYLES } from './auth-form.styles';
import { AuthLayoutComponent } from './auth-layout.component';

const INVALID_LINK = 'Връзката е невалидна или е изтекла. Поискайте нова.';

/** `/nova-parola?token=…&email=…` from the reset email. */
@Component({
  selector: 'astex-reset-password-page',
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
    <astex-auth-layout title="Нова парола" heading="Задайте нова парола">
      @if (linkInvalid()) {
        <p class="notice" role="alert">{{ invalidText }}</p>
        <p class="help"><a routerLink="/zabravena-parola">Поискайте нова връзка</a></p>
      } @else {
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="form-grid">
            <astex-field label="Имейл">
              <input astexControl type="email" [value]="email" readonly />
            </astex-field>
            <astex-field label="Нова парола">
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
            {{ busy() ? 'Запазване…' : 'Запази новата парола' }}
          </button>
        </form>
      }
      <p authBottom><a routerLink="/vhod">Обратно към вход</a></p>
    </astex-auth-layout>
  `,
  styles: AUTH_FORM_STYLES,
})
export class ResetPasswordPage {
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;
  protected readonly token = this.query.get('token') ?? '';
  protected readonly email = this.query.get('email') ?? '';
  protected readonly invalidText = INVALID_LINK;

  protected readonly busy = signal(false);
  protected readonly formError = signal('');
  /** Missing parameters, or the server said the token is wrong or expired. */
  protected readonly linkInvalid = signal(!this.token || !this.email);

  protected readonly form = new FormGroup({
    password: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        minPassword,
        Validators.maxLength(200),
        // The email is not a form control here: compare against the query value.
        (c) =>
          this.email && String(c.value ?? '').toLowerCase() === this.email.trim().toLowerCase()
            ? { message: 'Паролата не може да съвпада с имейла.' }
            : null,
      ],
    }),
    password_confirmation: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sameAsPassword('password')],
    }),
  });

  constructor() {
    linkPasswordControls(this.form, { password: 'password', confirm: 'password_confirmation' });
  }

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    this.formError.set('');
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      firstInvalidElement(this.host.nativeElement)?.focus();
      return;
    }
    this.busy.set(true);
    try {
      await this.session.resetPassword({
        token: this.token,
        email: this.email,
        ...this.form.getRawValue(),
      });
      this.toast.show('Паролата е сменена.');
      await this.router.navigateByUrl('/profil');
    } catch (e) {
      const error = toApiError(e);
      if (error.status === 422 && error.errors?.['token']) {
        this.linkInvalid.set(true);
      } else {
        this.formError.set(applyServerErrors(this.form, error));
        firstInvalidElement(this.host.nativeElement)?.focus();
      }
    } finally {
      this.busy.set(false);
    }
  }
}
