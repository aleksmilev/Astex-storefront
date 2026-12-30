import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { InquiryApi } from '../../core/api/inquiry-api.service';
import { toApiError } from '../../core/api/api.service';
import { ContentStore } from '../../data/content.store';
import { applyServerErrors, firstInvalidElement } from '../../shared/forms/server-errors';
import { bgEmail, bgPhone, requiredTrimmed } from '../../shared/forms/validators';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { ControlDirective, FieldComponent } from '../../shared/ui/field/field.component';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { SITE_TYPE_OPTIONS, SiteType } from './websites.data';

/**
 * «Запитване за сайт» (`#form`): the intro with the shop's phone and email, and the website inquiry form. The
 * package buttons of the page call `selectType()`, which preselects the site type, scrolls here and focuses the
 * first empty required field. A successful send resets the form (type back to «Фирмен сайт») and says so in the
 * status line; there is no toast.
 */
@Component({
  selector: 'astex-website-form',
  imports: [ReactiveFormsModule, FieldComponent, ControlDirective, ButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { id: 'form' },
  template: `
    <div class="intro">
      <h2>Запитване за сайт</h2>
      <p>
        Опишете накратко какво ви трябва. Връщаме отговор с въпроси или оферта в срок от 1 работен
        ден.
      </p>
      <ul>
        <li><astex-icon name="phone" />{{ phone() }}</li>
        <li><astex-icon name="mail" />{{ email() }}</li>
      </ul>
    </div>
    <form id="website-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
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
      <astex-field label="Телефон" optional>
        <input astexControl formControlName="phone" type="tel" autocomplete="tel" maxlength="20" />
      </astex-field>
      <astex-field class="full" label="Какъв сайт ви трябва">
        <select astexControl formControlName="site_type">
          @for (option of options; track option.value) {
            <option [value]="option.value">{{ option.label }}</option>
          }
        </select>
      </astex-field>
      <astex-field class="full" label="Описание">
        <textarea
          astexControl
          formControlName="message"
          rows="5"
          maxlength="5000"
          required
          placeholder="С какво се занимава фирмата, какви страници са нужни, има ли сайтове, които ви харесват"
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
      <div class="actions full">
        <span class="thanks">Благодарим, че се свързвате с нас.</span>
        <button astexBtn type="submit" [disabled]="busy()">Изпрати запитването</button>
      </div>
      <p id="website-status" class="full status" [class.error]="isError()" role="status">
        {{ status() }}
      </p>
    </form>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: 28px 48px;
      padding: clamp(20px, 2.6vw, 36px);
      scroll-margin-top: 16px;
      background: #fff;
      border: 1px solid #dfe3ea;
      border-radius: 6px;
    }
    .intro {
      flex: 1 1 300px;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    h2 {
      margin: 0;
      font-family: var(--font-condensed);
      font-weight: 800;
      font-size: 30px;
      line-height: 1.1;
      text-transform: uppercase;
      color: #181626;
    }
    .intro p {
      margin: 0;
      color: #414d5f;
    }
    ul {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin: 4px 0 0;
      padding: 0;
      font-size: 15px;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    form {
      flex: 2 1 480px;
      min-width: 0;
      position: relative;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
      gap: 16px;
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
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px 24px;
    }
    .thanks {
      flex: 1 1 260px;
      font-size: 14px;
      color: #5b6676;
    }
    .status {
      margin: 0;
      font-weight: 600;
      color: var(--success);
    }
    .status.error {
      color: var(--danger);
    }
    .status:empty {
      display: none;
    }
  `,
})
export class WebsiteFormComponent {
  private readonly api = inject(InquiryApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly content = inject(ContentStore);

  protected readonly options = SITE_TYPE_OPTIONS;
  protected readonly phone = this.content.text('shared.phone');
  protected readonly email = this.content.text('shared.email');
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
    phone: new FormControl('', { nonNullable: true, validators: [bgPhone] }),
    site_type: new FormControl<SiteType>('site', { nonNullable: true }),
    message: new FormControl('', {
      nonNullable: true,
      validators: [requiredTrimmed, Validators.maxLength(5000)],
    }),
    website: new FormControl('', { nonNullable: true }),
  });

  /** A package button preselects its type (the hero button passes none): it scroll to the form (smooth unless reduced motion) and start typing. */
  selectType(type?: SiteType): void {
    if (type) {
      this.form.controls.site_type.setValue(type);
    }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.host.nativeElement.scrollIntoView({
      behavior: reduce ? 'auto' : 'smooth',
      block: 'start',
    });
    const c = this.form.controls;
    const first = (['name', 'email', 'message'] as const).find((k) => !c[k].value.trim());
    this.host.nativeElement
      .querySelector<HTMLElement>(`[formcontrolname=${first ?? 'message'}]`)
      ?.focus({ preventScroll: true });
  }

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
      await this.api.submitWebsite({
        name: v.name.trim(),
        company: v.company.trim(),
        email: v.email.trim(),
        phone: v.phone.trim(),
        site_type: v.site_type,
        message: v.message.trim(),
        website: v.website,
      });
      this.form.reset({ site_type: 'site' });
      this.status.set('Запитването е прието. Ще се свържем с вас.');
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
