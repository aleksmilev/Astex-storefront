import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toApiError } from '../../../core/api/api.service';
import { safeNext } from '../../../core/auth/safe-next';
import { SessionStore } from '../../../data/session.store';
import { applyServerErrors, firstInvalidElement } from '../../../shared/forms/server-errors';
import { bgEmail, requiredTrimmed } from '../../../shared/forms/validators';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { ControlDirective, FieldComponent } from '../../../shared/ui/field/field.component';
import { AUTH_FORM_STYLES } from './auth-form.styles';
import { AuthLayoutComponent } from './auth-layout.component';

/** `/vhod`. On success the customer goes to the safe `next` (or `/profil`) without a toast. */
@Component({
  selector: 'astex-login-page',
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
    <astex-auth-layout title="Вход" heading="Добре дошли" lead="Влезте с вашия имейл и парола.">
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="form-grid">
          <astex-field label="Имейл">
            <input
              astexControl
              formControlName="email"
              type="email"
              autocomplete="username"
              placeholder="name@example.com"
              required
            />
          </astex-field>
          <astex-field label="Парола">
            <input
              astexControl
              formControlName="password"
              type="password"
              autocomplete="current-password"
              placeholder="Въведете парола"
              required
            />
          </astex-field>
        </div>
        <a class="auth-forgot" routerLink="/zabravena-parola">Забравена парола?</a>
        @if (formError()) {
          <p class="form-error" role="alert">{{ formError() }}</p>
        }
        <button astexBtn type="submit" [disabled]="busy()">
          {{ busy() ? 'Проверка…' : 'Вход' }}
        </button>
      </form>
      <p authBottom>
        Нямате профил?
        <a routerLink="/registratsia" [queryParams]="nextParams()">Регистрирайте се</a>
      </p>
    </astex-auth-layout>
  `,
  styles: AUTH_FORM_STYLES,
})
export class LoginPage {
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly busy = signal(false);
  protected readonly formError = signal('');

  protected readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [requiredTrimmed, bgEmail] }),
    password: new FormControl('', { nonNullable: true, validators: [requiredTrimmed] }),
  });

  private get next(): string | null {
    return this.route.snapshot.queryParamMap.get('next');
  }

  /** `?next` is kept on the link to registration. */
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
    const { email, password } = this.form.getRawValue();
    this.busy.set(true);
    try {
      await this.session.login(email.trim(), password);
      await this.router.navigateByUrl(safeNext(this.next));
    } catch (e) {
      this.formError.set(applyServerErrors(this.form, toApiError(e)));
      firstInvalidElement(this.host.nativeElement)?.focus();
    } finally {
      this.busy.set(false);
    }
  }
}
