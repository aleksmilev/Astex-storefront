import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { toApiError } from '../../core/api/api.service';
import { InquiryApi } from '../../core/api/inquiry-api.service';
import { ToastService } from '../../core/toast/toast.service';
import { applyServerErrors, firstInvalidElement } from '../../shared/forms/server-errors';
import { bgEmail, bgPhone, requiredTrimmed } from '../../shared/forms/validators';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { ControlDirective, FieldComponent } from '../../shared/ui/field/field.component';
import { ProductQuestionInput } from './product-question.token';

const HINT = 'Полетата без „по избор“ са задължителни.';

/**
 * «Въпрос за продукта?»: the question form in the product page's `#product-question` slot (provided through
 * `PRODUCT_QUESTION_COMPONENT`). Sends `POST /api/inquiries/question` with the product id, then resets, says so in
 * the status line and shows a toast.
 */
@Component({
  selector: 'astex-product-question-form',
  imports: [ReactiveFormsModule, FieldComponent, ControlDirective, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="panel product-question">
      <div>
        <h2 class="section-title">Въпрос за продукта?</h2>
        <p>
          Нуждаете се от повече информация, съвет за съвместимост или индивидуални условия? Нашият
          екип ще ви помогне.
        </p>
        <div class="question-product">
          <span class="label">Относно продукт</span>
          <strong>{{ product().name }}</strong>
          <span class="code">Код: {{ product().sku }}</span>
        </div>
      </div>
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="grid">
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
          <astex-field label="Фирма" optional>
            <input
              astexControl
              formControlName="company"
              type="text"
              autocomplete="organization"
              maxlength="220"
            />
          </astex-field>
          <astex-field label="Телефон" optional>
            <input
              astexControl
              formControlName="phone"
              type="tel"
              autocomplete="tel"
              maxlength="20"
            />
          </astex-field>
          <astex-field class="full" label="Вашият въпрос">
            <textarea
              astexControl
              formControlName="message"
              rows="4"
              maxlength="5000"
              required
              placeholder="Как можем да ви помогнем?"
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
        <div class="question-submit">
          <button astexBtn type="submit" [disabled]="busy()">
            {{ busy() ? 'Изпращане…' : 'Изпрати въпрос' }}
          </button>
          <span class="status" [class.error]="isError()" role="status">{{ status() }}</span>
        </div>
      </form>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .product-question {
      display: grid;
      grid-template-columns: minmax(230px, 1fr) minmax(0, 1.7fr);
      gap: 36px;
      padding: 30px;
      background: #fff;
      border: 1px solid var(--line);
      border-top: 3px solid var(--accent);
      border-radius: var(--radius);
    }
    h2 {
      margin: 0;
      font-size: 30px;
    }
    p {
      margin: 10px 0 0;
    }
    .question-product {
      display: grid;
      gap: 5px;
      margin-top: 24px;
      padding: 16px;
      background: #f3f5f8;
      border-left: 3px solid var(--accent);
      border-radius: 3px;
    }
    .label,
    .code {
      font-size: 14px;
      color: var(--muted);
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
    .question-submit {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 14px;
    }
    .status {
      font-size: 14px;
      color: var(--muted);
    }
    .status.error {
      font-weight: 600;
      color: var(--danger);
    }
    @media (max-width: 760px) {
      .product-question {
        grid-template-columns: 1fr;
        gap: 20px;
        padding: 18px;
      }
      .grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class ProductQuestionFormComponent {
  private readonly api = inject(InquiryApi);
  private readonly toast = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly product = input.required<ProductQuestionInput>();

  protected readonly busy = signal(false);
  protected readonly status = signal(HINT);
  protected readonly isError = signal(false);

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [requiredTrimmed, Validators.maxLength(220)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [requiredTrimmed, bgEmail, Validators.maxLength(254)],
    }),
    company: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(220)] }),
    phone: new FormControl('', { nonNullable: true, validators: [bgPhone] }),
    message: new FormControl('', {
      nonNullable: true,
      validators: [requiredTrimmed, Validators.maxLength(5000)],
    }),
    website: new FormControl('', { nonNullable: true }),
  });

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    this.isError.set(false);
    this.status.set(HINT);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      firstInvalidElement(this.host.nativeElement)?.focus();
      return;
    }

    const v = this.form.getRawValue();
    this.busy.set(true);
    try {
      await this.api.submitQuestion({
        product_id: this.product().id,
        name: v.name.trim(),
        email: v.email.trim(),
        company: v.company.trim(),
        phone: v.phone.trim(),
        message: v.message.trim(),
        website: v.website,
      });
      this.form.reset();
      this.status.set('Благодарим! Въпросът е приет.');
      this.toast.show('Въпросът е приет.');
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
