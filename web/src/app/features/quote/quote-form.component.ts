import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiError, toApiError } from '../../core/api/api.service';
import { InquiryApi } from '../../core/api/inquiry-api.service';
import { isBrowser } from '../../core/platform';
import { bgEmail, bgPhone, requiredTrimmed } from '../../shared/forms/validators';
import { applyServerErrors, firstInvalidElement } from '../../shared/forms/server-errors';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { FieldComponent, ControlDirective } from '../../shared/ui/field/field.component';
import { PanelComponent } from '../../shared/ui/panel/panel.component';

export const QUOTE_DRAFT_KEY = 'astex-quote-draft';
const MAX_MESSAGE = 5000;

type DraftKey = 'name' | 'company' | 'email' | 'phone' | 'message';
const DRAFT_KEYS: readonly DraftKey[] = ['name', 'company', 'email', 'phone', 'message'];

/**
 * «Данни за запитването»: the contact form of the quote request. It is a sibling of the list, not a child, so
 * list changes and VAT toggles never re-render it. The draft is kept in `sessionStorage` (browser only) while the
 * visitor types and cleared on success. «Какво ви е необходимо?» is required only while the list is empty.
 */
@Component({
  selector: 'astex-quote-form',
  imports: [ReactiveFormsModule, PanelComponent, ButtonComponent, FieldComponent, ControlDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-panel>
      <form id="quote-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <h2>Данни за запитването</h2>
        <div class="form-grid">
          <astex-field label="Име и фамилия">
            <input
              astexControl
              formControlName="name"
              type="text"
              autocomplete="name"
              maxlength="220"
              required
            />
          </astex-field>
          <astex-field label="Фирма" optional>
            <input
              astexControl
              formControlName="company"
              type="text"
              autocomplete="organization"
              maxlength="220"
            />
          </astex-field>
          <astex-field label="Имейл">
            <input
              astexControl
              formControlName="email"
              type="email"
              autocomplete="email"
              maxlength="254"
              required
            />
          </astex-field>
          <astex-field label="Телефон">
            <input
              astexControl
              formControlName="phone"
              type="tel"
              autocomplete="tel"
              maxlength="20"
              required
            />
          </astex-field>
          <astex-field class="full" [label]="messageLabel()" errorLabel="Какво ви е необходимо?">
            <textarea
              astexControl
              formControlName="message"
              rows="4"
              [maxlength]="maxMessage"
              [attr.aria-required]="hasItems() ? null : 'true'"
            ></textarea>
          </astex-field>
          <input
            class="hp"
            type="text"
            formControlName="website"
            tabindex="-1"
            autocomplete="off"
            aria-hidden="true"
          />
        </div>
        @if (formError()) {
          <p class="form-error" role="alert">{{ formError() }}</p>
        }
        <button astexBtn type="submit" [disabled]="busy()">
          {{ busy() ? 'Изпращане…' : 'Изпрати запитване' }}
        </button>
      </form>
    </astex-panel>
  `,
  styles: `
    :host {
      display: block;
    }
    h2 {
      margin: 0 0 16px;
      font-size: 28px;
    }
    .form-grid {
      position: relative;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
      margin-bottom: 20px;
    }
    .full {
      grid-column: 1 / -1;
    }
    .hp {
      position: absolute;
      left: -9999px;
      width: 1px;
      height: 1px;
      opacity: 0;
    }
    .form-error {
      margin: 0 0 16px;
      font-weight: 600;
      color: var(--danger);
    }
    @media (max-width: 760px) {
      .form-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class QuoteFormComponent {
  private readonly api = inject(InquiryApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly browser = isBrowser();

  /** The quote list has at least one sendable line: the message becomes optional. */
  readonly hasItems = input.required<boolean>();
  /** The server accepted the request: the number to show. */
  readonly submitted = output<string>();

  protected readonly maxMessage = MAX_MESSAGE;
  protected readonly busy = signal(false);
  protected readonly formError = signal('');

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [requiredTrimmed, Validators.maxLength(220)],
    }),
    company: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(220)] }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [requiredTrimmed, bgEmail, Validators.maxLength(254)],
    }),
    phone: new FormControl('', { nonNullable: true, validators: [requiredTrimmed, bgPhone] }),
    message: new FormControl('', { nonNullable: true }),
    website: new FormControl('', { nonNullable: true }),
  });

  protected readonly messageLabel = computed(
    () => `Какво ви е необходимо? ${this.hasItems() ? '(по избор)' : '(задължително)'}`,
  );

  constructor() {
    this.restoreDraft();

    // The message validator follows the list, live.
    effect(() => {
      const message = this.form.controls.message;
      message.setValidators(
        this.hasItems()
          ? [Validators.maxLength(MAX_MESSAGE)]
          : [requiredTrimmed, Validators.maxLength(MAX_MESSAGE)],
      );
      message.updateValueAndValidity({ emitEvent: true });
    });

    if (this.browser) {
      this.form.valueChanges
        .pipe(takeUntilDestroyed(inject(DestroyRef)))
        .subscribe(() => this.saveDraft());
    }
  }

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    this.formError.set('');

    this.form.markAllAsTouched();
    if (this.form.invalid) {
      afterNextRender(() => firstInvalidElement(this.host.nativeElement)?.focus(), {
        injector: this.injector,
      });
      return;
    }

    const v = this.form.getRawValue();
    this.busy.set(true);
    try {
      const result = await this.api.submitQuote({
        name: v.name.trim(),
        company: v.company.trim(),
        email: v.email.trim(),
        phone: v.phone.trim(),
        message: v.message.trim(),
        website: v.website,
      });
      this.form.reset();
      this.clearDraft();
      this.submitted.emit(result.number);
    } catch (e) {
      const error: ApiError = toApiError(e);
      this.formError.set(applyServerErrors(this.form, error));
      afterNextRender(() => firstInvalidElement(this.host.nativeElement)?.focus(), {
        injector: this.injector,
      });
    } finally {
      this.busy.set(false);
    }
  }

  private saveDraft(): void {
    try {
      const v = this.form.getRawValue();
      const draft = Object.fromEntries(DRAFT_KEYS.map((k) => [k, v[k]]));
      sessionStorage.setItem(QUOTE_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Storage can be unavailable or full: the draft is a convenience only.
    }
  }

  private restoreDraft(): void {
    if (!this.browser) return;
    try {
      const raw = sessionStorage.getItem(QUOTE_DRAFT_KEY);
      const draft = raw ? (JSON.parse(raw) as Partial<Record<DraftKey, unknown>>) : null;
      if (!draft) return;
      for (const key of DRAFT_KEYS) {
        if (typeof draft[key] === 'string') this.form.controls[key].setValue(draft[key]);
      }
    } catch {
      // A broken draft is ignored.
    }
  }

  private clearDraft(): void {
    if (!this.browser) return;
    try {
      sessionStorage.removeItem(QUOTE_DRAFT_KEY);
    } catch {
      // ignore
    }
  }
}
