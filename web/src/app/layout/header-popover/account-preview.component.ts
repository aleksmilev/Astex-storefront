import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiError } from '../../core/api/api.service';
import { ToastService } from '../../core/toast/toast.service';
import { SessionStore } from '../../data/session.store';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { HeaderPopoverService } from './header-popover.service';

/**
 * Popover body for the account action. A guest sees the intro, the quick login form and the registration
 * prompt; a signed-in customer sees their name, three links and «Изход».
 * The quick login signs in through the session store, closes the popover and stays on the current page.
 */
@Component({
  selector: 'astex-account-preview',
  imports: [ReactiveFormsModule, RouterLink, ButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (session.signedIn()) {
      <div class="profile">
        <span class="avatar" aria-hidden="true">{{ session.customer()?.initials }}</span>
        <div>
          <strong>{{ session.customer()?.name || 'Моят профил' }}</strong>
          <small>{{ session.customer()?.email }}</small>
        </div>
      </div>
      <div class="links">
        <a routerLink="/profil"><astex-icon name="user" [size]="19" />Моят профил</a>
        <a routerLink="/lyubimi"><astex-icon name="heart" [size]="19" />Любими продукти</a>
        <a routerLink="/kolichka"><astex-icon name="cart" [size]="19" />Количка</a>
      </div>
      <div class="footer">
        <button astexBtn="secondary" type="button" class="block" data-logout (click)="logout()">
          Изход
        </button>
      </div>
    } @else {
      <div class="intro">
        <strong>Вашето ИТ оборудване на едно място.</strong>
        <p>Влезте за бърз достъп до вашия профил.</p>
      </div>
      <form class="login" [formGroup]="form" (ngSubmit)="submit()">
        <label class="field"
          >Имейл
          <span class="input">
            <astex-icon name="mail" [size]="19" />
            <input
              type="email"
              formControlName="email"
              placeholder="name@example.com"
              autocomplete="username"
            />
          </span>
        </label>
        <label class="field"
          >Парола
          <span class="input">
            <astex-icon name="lock" [size]="19" />
            <input
              type="password"
              formControlName="password"
              placeholder="Въведете парола"
              autocomplete="current-password"
            />
          </span>
        </label>
        @if (error(); as message) {
          <p class="error" role="alert">{{ message }}</p>
        }
        <a class="forgot" routerLink="/zabravena-parola">Забравена парола?</a>
        <button astexBtn type="submit" class="block" [disabled]="pending()">
          {{ pending() ? 'Проверка…' : 'Вход' }}
        </button>
      </form>
      <div class="footer">
        <div class="register-text">
          <strong>Нямате профил?</strong>
          <p>Създайте личен клиентски профил.</p>
        </div>
        <a astexBtn="secondary" routerLink="/registratsia" class="block">Регистрация</a>
        <a class="text-link" routerLink="/vhod">Към страницата за вход</a>
      </div>
    }
  `,
  styles: `
    .intro {
      margin: 16px 18px 0;
      padding: 13px 15px;
      background: #f3f5f8;
      border-left: 3px solid var(--accent);
      border-radius: 5px;
    }
    .intro strong {
      font-size: 14px;
    }
    p {
      margin: 3px 0 0;
      font-size: 13px;
      color: var(--muted);
    }
    .login {
      display: grid;
      gap: 12px;
      padding: 16px 18px;
    }
    .field {
      display: grid;
      gap: 6px;
      font-weight: 700;
      font-size: 14px;
    }
    .input {
      display: flex;
      align-items: center;
      gap: 9px;
      min-height: 44px;
      padding: 0 12px;
      font-weight: 400;
      color: #77768c;
      background: #fff;
      border: 1px solid #d8dce6;
      border-radius: 7px;
    }
    .input:focus-within {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px #5b3fd619;
    }
    input {
      flex: 1;
      min-width: 0;
      padding: 11px 0;
      font-size: 15px;
      color: var(--text);
      background: transparent;
      border: 0;
      outline: none;
    }
    .forgot {
      display: block;
      margin-top: -2px;
      font-size: 14px;
      font-weight: 600;
      text-align: right;
      color: var(--accent);
    }
    .block {
      width: 100%;
      font-size: 14px;
    }
    .footer {
      padding: 16px 18px 18px;
      background: #f8f9fc;
      border-top: 1px solid #e9e9f1;
    }
    .register-text {
      margin-bottom: 12px;
    }
    .register-text strong {
      font-size: 15px;
    }
    .error {
      margin: -2px 0 0;
      font-size: 13px;
      font-weight: 600;
      color: #b3261e;
    }
    .profile {
      display: flex;
      gap: 12px;
      align-items: center;
      padding: 19px;
    }
    .avatar {
      display: grid;
      flex: none;
      place-items: center;
      width: 48px;
      height: 48px;
      font-weight: 800;
      color: var(--accent);
      background: #eee9ff;
      border-radius: 50%;
    }
    .profile small {
      display: block;
      font-size: 13px;
      color: var(--muted);
      overflow-wrap: anywhere;
    }
    .links {
      display: grid;
      padding: 0 16px 14px;
    }
    .links a {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      font-weight: 600;
      border-bottom: 1px solid #eeeef2;
      border-radius: 6px;
    }
    .links a:hover {
      color: var(--accent);
      text-decoration: none;
      background: #f7f5ff;
    }
    .text-link {
      display: block;
      padding: 11px 0 0;
      font-size: 14px;
      font-weight: 700;
      text-align: center;
      text-decoration: none;
      color: var(--accent);
    }
  `,
})
export class AccountPreviewComponent {
  protected readonly session = inject(SessionStore);
  private readonly popover = inject(HeaderPopoverService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected async submit(): Promise<void> {
    if (this.pending()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.error.set('Въведете имейл и парола.');
      return;
    }
    this.pending.set(true);
    this.error.set(null);
    const { email, password } = this.form.getRawValue();
    try {
      await this.session.login(email.trim(), password);
      this.form.reset();
      this.popover.close(false);
      this.toast.show('Влязохте в профила си.');
    } catch (err) {
      this.error.set(this.messageOf(err));
    } finally {
      this.pending.set(false);
    }
  }

  protected async logout(): Promise<void> {
    await this.session.logout();
    this.popover.close(false);
    await this.router.navigateByUrl('/');
    this.toast.show('Излязохте от профила си.');
  }

  private messageOf(err: unknown): string {
    if (err instanceof ApiError) {
      return err.errors?.['email']?.[0] ?? err.message;
    }
    return 'Възникна грешка. Опитайте отново.';
  }
}
