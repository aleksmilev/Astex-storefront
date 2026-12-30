import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { toApiError } from '../../../core/api/api.service';
import { SessionStore } from '../../../data/session.store';
import { applyServerErrors, firstInvalidElement } from '../../../shared/forms/server-errors';
import { bgEmail, requiredTrimmed } from '../../../shared/forms/validators';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { ControlDirective, FieldComponent } from '../../../shared/ui/field/field.component';
import { AUTH_FORM_STYLES } from './auth-form.styles';
import { AuthLayoutComponent } from './auth-layout.component';

/** Same text the server answers with, so a limited request looks exactly like a normal one. */
export const RESET_SENT =
  'Ако има профил с този имейл, изпратихме инструкции за нова парола. Проверете пощата си.';

/** `/zabravena-parola`. Always ends with the same privacy-safe notice, whether or not the email has an account. */
@Component({
  selector: 'astex-forgot-password-page',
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
      title="Забравена парола"
      heading="Възстановяване на парола"
      lead="Въведете имейла, свързан с вашия профил."
    >
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="form-grid">
          <astex-field label="Имейл">
            <input
              astexControl
              formControlName="email"
              type="email"
              autocomplete="email"
              placeholder="name@example.com"
              required
            />
          </astex-field>
        </div>
        @if (formError()) {
          <p class="form-error" role="alert">{{ formError() }}</p>
        }
        <button astexBtn type="submit" [disabled]="busy()">
          {{ busy() ? 'Изпращане…' : 'Изпрати инструкции' }}
        </button>
        @if (sent()) {
          <p id="reset-status" class="notice" role="status">{{ sentText }}</p>
        }
      </form>
      <p authBottom><a routerLink="/vhod">Обратно към вход</a></p>
    </astex-auth-layout>
  `,
  styles: AUTH_FORM_STYLES,
})
export class ForgotPasswordPage {
  private readonly session = inject(SessionStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly sentText = RESET_SENT;
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly formError = signal('');

  protected readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [requiredTrimmed, bgEmail] }),
  });

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    this.formError.set('');
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      firstInvalidElement(this.host.nativeElement)?.focus();
      return;
    }
    this.busy.set(true);
    this.sent.set(false);
    try {
      await this.session.forgotPassword(this.form.getRawValue().email.trim());
      this.showSent();
    } catch (e) {
      const error = toApiError(e);
      if (error.status === 429) {
        // A limited request must look like a normal one (no hint about the account).
        this.showSent();
      } else {
        this.formError.set(applyServerErrors(this.form, error));
        firstInvalidElement(this.host.nativeElement)?.focus();
      }
    } finally {
      this.busy.set(false);
    }
  }

  private showSent(): void {
    this.form.reset({ email: '' });
    this.sent.set(true);
  }
}
