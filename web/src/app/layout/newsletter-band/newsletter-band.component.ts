import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, toApiError } from '../../core/api/api.service';
import { ToastService } from '../../core/toast/toast.service';

const SUCCESS = 'Изпратихме ви имейл за потвърждение на абонамента.';
const GENERIC_ERROR = 'Възникна грешка. Опитайте отново.';

/**
 * The purple newsletter band above the footer (hidden on cart, account and checkout pages by the shell).
 * Posts to `POST /api/newsletter` (ApiService fetches the CSRF cookie first). The hidden `website` field is a
 * honeypot: people never see it, bots fill it and the server drops the request silently.
 */
@Component({
  selector: 'astex-newsletter-band',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="band on-dark" aria-labelledby="newsletter-title">
      <div class="container inner">
        <div class="copy">
          <h2 id="newsletter-title">Оферти и нови цени по имейл</h2>
          <p>
            С абонамента приемате
            <a routerLink="/info/poveritelnost">политиката за поверителност</a>.
          </p>
        </div>
        <form class="form" #form (submit)="submit($event, form)" novalidate>
          <label class="sr-only" for="newsletter-email">Имейл за бюлетина</label>
          <input
            id="newsletter-email"
            #email
            type="email"
            name="email"
            placeholder="Вашият имейл"
            autocomplete="email"
            maxlength="254"
            required
          />
          <input
            #website
            class="hp"
            type="text"
            name="website"
            tabindex="-1"
            autocomplete="off"
            aria-hidden="true"
          />
          <button type="submit" [disabled]="busy()">Абонирай се</button>
        </form>
      </div>
    </section>
  `,
  styles: `
    .band {
      background: var(--accent);
      color: #fff;
    }
    .inner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 20px 40px;
      padding-block: 36px;
    }
    h2 {
      margin: 0 0 6px;
      font-size: 28px;
      color: #fff;
    }
    p {
      margin: 0;
      font-size: 14px;
      color: #e6e1fb;
    }
    p a {
      color: #fff;
      text-decoration: underline;
    }
    .form {
      position: relative;
      display: flex;
      flex: 0 1 460px;
      gap: 8px;
      min-width: 0;
      max-width: 100%;
    }
    input[type='email'] {
      flex: 1;
      width: 0;
      min-width: 0;
      min-height: 46px;
      padding: 0 14px;
      border: 0;
      border-radius: 6px;
      font: inherit;
      color: var(--ink);
      background: #fff;
    }
    .hp {
      position: absolute;
      left: -9999px;
      width: 1px;
      height: 1px;
      opacity: 0;
    }
    button {
      min-height: 46px;
      padding: 0 20px;
      border: 0;
      border-radius: 6px;
      font: inherit;
      font-weight: 700;
      color: var(--ink);
      background: var(--lime);
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.6;
      cursor: wait;
    }
    @media (max-width: 760px) {
      .inner {
        padding-block: 28px;
      }
      h2 {
        font-size: 24px;
      }
      .form {
        flex: 1 1 100%;
      }
    }
  `,
})
export class NewsletterBandComponent {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  protected readonly busy = signal(false);

  protected submit(event: Event, form: HTMLFormElement): void {
    event.preventDefault();
    if (this.busy()) {
      return;
    }
    if (!form.reportValidity()) {
      return;
    }
    const email = form.elements.namedItem('email') as HTMLInputElement;
    const website = form.elements.namedItem('website') as HTMLInputElement;

    this.busy.set(true);
    this.api
      .post<{ message?: string }>('/api/newsletter', {
        email: email.value.trim(),
        website: website.value,
      })
      .subscribe({
        next: (res) => {
          form.reset();
          this.busy.set(false);
          this.toast.show(res?.message || SUCCESS);
        },
        error: (err: unknown) => {
          this.busy.set(false);
          const error = toApiError(err);
          const message =
            error.status === 429 || error.status === 422 ? error.message : GENERIC_ERROR;
          this.toast.show(message);
        },
      });
  }
}
