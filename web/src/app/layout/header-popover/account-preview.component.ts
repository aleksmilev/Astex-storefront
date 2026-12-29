import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { IconComponent } from '../../shared/ui/icon/icon.component';

/**
 * Popover body for a visitor who is not signed in: intro, quick login form and the registration prompt.
 * Segment 13 replaces the submit with a real login and adds the signed-in body here (an `@if` on the session).
 * For now the submit only opens `/vhod?email=<email>`; the password never goes into a URL.
 */
@Component({
  selector: 'astex-account-preview',
  imports: [RouterLink, ButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="intro">
      <strong>Вашето ИТ оборудване на едно място.</strong>
      <p>Влезте за бърз достъп до вашия профил.</p>
    </div>
    <form class="login" (submit)="submit($event)">
      <label class="field"
        >Имейл
        <span class="input">
          <astex-icon name="mail" [size]="19" />
          <input
            type="email"
            name="email"
            required
            placeholder="name@example.com"
            autocomplete="off"
          />
        </span>
      </label>
      <label class="field"
        >Парола
        <span class="input">
          <astex-icon name="lock" [size]="19" />
          <input
            type="password"
            name="password"
            required
            placeholder="Въведете парола"
            autocomplete="off"
          />
        </span>
      </label>
      <a class="forgot" routerLink="/zabravena-parola">Забравена парола?</a>
      <button astexBtn type="submit" class="block">Вход</button>
    </form>
    <div class="footer">
      <div class="register-text">
        <strong>Нямате профил?</strong>
        <p>Създайте личен клиентски профил.</p>
      </div>
      <a astexBtn="secondary" routerLink="/registratsia" class="block">Регистрация</a>
      <a class="text-link" routerLink="/vhod">Към страницата за вход</a>
    </div>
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
  private readonly router = inject(Router);

  protected submit(event: Event): void {
    event.preventDefault();
    const email = new FormData(event.target as HTMLFormElement).get('email');
    void this.router.navigate(['/vhod'], { queryParams: { email: String(email ?? '').trim() } });
  }
}
