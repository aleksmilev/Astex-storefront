import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { toApiError } from '../../core/api/api.service';
import { ContactSubject, InquiryApi } from '../../core/api/inquiry-api.service';
import { ToastService } from '../../core/toast/toast.service';
import { applyServerErrors, firstInvalidElement } from '../../shared/forms/server-errors';
import { bgEmail, requiredTrimmed } from '../../shared/forms/validators';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { ControlDirective, FieldComponent } from '../../shared/ui/field/field.component';

export const CONTACT_SUBJECTS: readonly { value: ContactSubject; label: string }[] = [
  { value: 'products', label: 'Продукти и оферти' },
  { value: 'delivery', label: 'Доставка' },
  { value: 'service', label: 'Сервиз' },
  { value: 'other', label: 'Друг въпрос' },
];

const THANKS = 'Благодарим! Съобщението е прието.';

/**
 * The contact form of `/info/kontakti`, under «Изпратете съобщение». Sends `POST /api/inquiries/contact`, then
 * resets, shows a toast and the same text in a status line.
 */
@Component({
  selector: 'astex-contact-form',
  imports: [ReactiveFormsModule, FieldComponent, ControlDirective, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <div class="grid">
        <astex-field label="Име">
          <input
            astexControl
            formControlName="name"
            type="text"
            autocomplete="name"
            maxlength="220"
            placeholder="Иван Иванов"
            required
          />
        </astex-field>
        <astex-field label="Фирма">
          <input
            astexControl
            formControlName="company"
            type="text"
            autocomplete="organization"
            maxlength="220"
            placeholder="Име на фирмата"
          />
        </astex-field>
        <astex-field label="Имейл">
          <input
            astexControl
            formControlName="email"
            type="email"
            autocomplete="email"
            maxlength="254"
            placeholder="name@example.com"
            required
          />
        </astex-field>
        <astex-field label="Тема">
          <select astexControl formControlName="subject">
            @for (s of subjects; track s.value) {
              <option [value]="s.value">{{ s.label }}</option>
            }
          </select>
        </astex-field>
        <astex-field class="full" label="Съобщение">
          <textarea
            astexControl
            formControlName="message"
            rows="5"
            maxlength="5000"
            required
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
      <button astexBtn type="submit" [disabled]="busy()">
        {{ busy() ? 'Изпращане…' : 'Изпрати съобщение' }}
      </button>
      <p class="status" [class.error]="isError()" role="status">{{ status() }}</p>
    </form>
  `,
  styles: `
    :host {
      display: block;
    }
    .grid {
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
    .status {
      margin: 12px 0 0;
      font-weight: 600;
      color: var(--success);
    }
    .status.error {
      color: var(--danger);
    }
    .status:empty {
      display: none;
    }
    @media (max-width: 760px) {
      .grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class ContactFormComponent {
  private readonly api = inject(InquiryApi);
  private readonly toast = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly subjects = CONTACT_SUBJECTS;
  protected readonly busy = signal(false);
  protected readonly status = signal('');
  protected readonly isError = signal(false);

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
    subject: new FormControl<ContactSubject>('products', { nonNullable: true }),
    message: new FormControl('', {
      nonNullable: true,
      validators: [requiredTrimmed, Validators.maxLength(5000)],
    }),
    website: new FormControl('', { nonNullable: true }),
  });

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    this.status.set('');
    this.isError.set(false);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      firstInvalidElement(this.host.nativeElement)?.focus();
      return;
    }

    const v = this.form.getRawValue();
    this.busy.set(true);
    try {
      await this.api.submitContact({
        name: v.name.trim(),
        company: v.company.trim(),
        email: v.email.trim(),
        subject: v.subject,
        message: v.message.trim(),
        website: v.website,
      });
      this.form.reset({ subject: 'products' });
      this.status.set(THANKS);
      this.toast.show(THANKS);
    } catch (e) {
      const rest = applyServerErrors(this.form, toApiError(e));
      if (rest) {
        this.status.set(rest);
        this.isError.set(true);
      }
      firstInvalidElement(this.host.nativeElement)?.focus();
    } finally {
      this.busy.set(false);
    }
  }
}
