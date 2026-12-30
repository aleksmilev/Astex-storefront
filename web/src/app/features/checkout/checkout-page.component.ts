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
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { debounceTime } from 'rxjs';
import { toApiError } from '../../core/api/api.service';
import { CheckoutApi, CheckoutBody, DeliveryMethod } from '../../core/api/checkout-api.service';
import { isBrowser } from '../../core/platform';
import { ShopConfigStore } from '../../core/pricing/shop-config.store';
import { SeoService } from '../../core/seo/seo.service';
import { VatModeService } from '../../core/vat-mode.service';
import { ToastService } from '../../core/toast/toast.service';
import { BasketStore } from '../../data/basket.store';
import { ContentStore } from '../../data/content.store';
import { SessionStore } from '../../data/session.store';
import { bgEmail, bgPhone, requiredTrimmed } from '../../shared/forms/validators';
import { applyServerErrors, firstInvalidElement } from '../../shared/forms/server-errors';
import { profileEik } from '../account/profile/profile-validators';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { CheckboxComponent } from '../../shared/ui/checkbox/checkbox.component';
import { ControlDirective, FieldComponent } from '../../shared/ui/field/field.component';
import { NoticeComponent } from '../../shared/ui/notice/notice.component';
import { PanelComponent } from '../../shared/ui/panel/panel.component';
import { CheckoutStepsComponent } from '../customer/checkout-steps.component';
import { CustomerShellComponent } from '../customer/customer-shell.component';
import { CheckoutSummaryComponent } from './checkout-summary.component';
import { CheckoutDraft, DRAFT_FIELDS, draftStore, lastOrderStore } from './checkout-storage';
import { blocksOrder } from './checkout-totals';

export const TERMS_REQUIRED = 'Трябва да приемете общите условия.';
export const ERROR_TOAST = 'Възникна грешка. Опитайте отново.';
const DRAFT_DEBOUNCE_MS = 300;

/** A random UUID for the `Idempotency-Key`. `crypto.randomUUID` needs a secure context, so fall back to getRandomValues. */
function newKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * `/porachka`, client-rendered and `noindex` (demo `checkout.html`, segment 14 rules 1–13): the invoice and delivery
 * form on the left, the live summary on the right. The form is a sibling of the summary, so quantity changes and the
 * VAT switch never recreate it. Values are prefilled once from the signed-in profile (only into empty fields) and
 * kept in `sessionStorage` until the order succeeds. The server re-prices everything; this page only mirrors it.
 */
@Component({
  selector: 'astex-checkout-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    CustomerShellComponent,
    CheckoutStepsComponent,
    CheckoutSummaryComponent,
    PanelComponent,
    ButtonComponent,
    NoticeComponent,
    CheckboxComponent,
    FieldComponent,
    ControlDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-customer-shell title="Поръчка">
      @switch (status()) {
        @case ('loading') {
          <astex-panel aria-busy="true" class="skeleton">
            <span class="bar"></span><span class="bar wide"></span><span class="bar"></span>
          </astex-panel>
        }
        @case ('error') {
          <astex-panel class="error" role="alert">
            <p>Количката не може да бъде заредена. Опитайте отново.</p>
            <button astexBtn type="button" (click)="retry()">Опитай отново</button>
          </astex-panel>
        }
        @case ('empty') {
          <astex-panel class="empty">
            <h2>Количката е празна</h2>
            <a astexBtn routerLink="/katalog">Към каталога</a>
          </astex-panel>
        }
        @default {
          <astex-checkout-steps [current]="2" />
          <div class="split">
            <astex-panel>
              <form id="checkout-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
                <h2>Данни за фактура и доставка</h2>
                @if (prefilled()) {
                  <p class="prefill">
                    Данните са попълнени от профила ви.
                    <a routerLink="/profil/danni">Промени профила</a>
                  </p>
                }
                <div class="form-grid">
                  <astex-field label="Име и фамилия">
                    <input
                      astexControl
                      formControlName="name"
                      type="text"
                      autocomplete="name"
                      maxlength="120"
                      required
                    />
                  </astex-field>
                  <astex-field label="Имейл">
                    <input
                      astexControl
                      formControlName="email"
                      type="email"
                      autocomplete="email"
                      maxlength="160"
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
                  <astex-field label="Град">
                    <input
                      astexControl
                      formControlName="city"
                      type="text"
                      autocomplete="address-level2"
                      maxlength="80"
                      required
                    />
                  </astex-field>
                  <astex-field label="Адрес за доставка" [optional]="isPickup()">
                    <input
                      astexControl
                      formControlName="address"
                      type="text"
                      autocomplete="street-address"
                      maxlength="200"
                      [required]="!isPickup()"
                    />
                  </astex-field>
                  <div class="delivery">
                    <astex-field label="Начин на доставка">
                      <select astexControl formControlName="delivery_method">
                        <option value="delivery">Доставка до адрес</option>
                        <option value="pickup">Вземане от офис</option>
                      </select>
                    </astex-field>
                    @if (isPickup()) {
                      <p class="hint">
                        Ще ви се обадим, когато поръчката е готова за вземане от офиса ни в
                        <span data-cms-group="shared.footer">{{ officeAddress() }}</span>.
                      </p>
                    }
                  </div>
                  <astex-field label="Фирма" optional>
                    <input
                      astexControl
                      formControlName="company"
                      type="text"
                      autocomplete="organization"
                      maxlength="160"
                    />
                  </astex-field>
                  <astex-field label="ЕИК" optional>
                    <input
                      astexControl
                      formControlName="eik"
                      type="text"
                      autocomplete="off"
                      inputmode="numeric"
                    />
                  </astex-field>
                  <astex-field class="full" label="Допълнителна информация" optional>
                    <textarea
                      astexControl
                      formControlName="notes"
                      rows="3"
                      maxlength="2000"
                    ></textarea>
                  </astex-field>
                </div>

                <astex-notice class="payment">
                  <strong>Плащане по банков път</strong>
                  <p>
                    След като потвърдим поръчката, ще ви изпратим проформа фактура с данни за
                    плащане по банков път. Фактура се издава за всяка поръчка.
                  </p>
                </astex-notice>

                <astex-checkbox formControlName="terms_accepted" [invalid]="termsInvalid()">
                  Запознат съм с
                  <a href="/info/obshti-uslovia" target="_blank" rel="noopener">общите условия</a>.
                </astex-checkbox>
                @if (termsInvalid()) {
                  <p class="error-text" role="alert">{{ termsRequired }}</p>
                }
                <p class="privacy">
                  Личните данни се обработват съгласно
                  <a href="/info/poveritelnost" target="_blank" rel="noopener"
                    >политиката за поверителност</a
                  >.
                </p>

                @if (blocked()) {
                  <astex-notice tone="danger" class="blocked" role="alert">
                    Премахнете недостъпните продукти, за да продължите.
                  </astex-notice>
                }
                @if (formError()) {
                  <p class="error-text" role="alert">{{ formError() }}</p>
                }
                <button astexBtn type="submit" [disabled]="busy() || blocked()">
                  {{ busy() ? 'Изпращане…' : 'Потвърди поръчката' }}
                </button>
              </form>
            </astex-panel>

            <astex-checkout-summary
              #summary
              [lines]="lines()"
              [method]="method()"
              [config]="shopConfig()"
            />
          </div>
        }
      }
    </astex-customer-shell>
  `,
  styles: `
    .split {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(270px, 340px);
      gap: 20px;
      align-items: start;
    }
    h2 {
      margin: 0 0 16px;
      font-size: 28px;
    }
    .prefill {
      margin: -4px 0 16px;
      font-size: 14px;
      color: var(--muted);
    }
    .prefill a {
      font-weight: 700;
      color: var(--accent);
    }
    .form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
    .full {
      grid-column: 1 / -1;
    }
    .hint {
      margin: 6px 0 0;
      font-size: 13px;
      color: var(--muted);
    }
    .payment {
      margin: 16px 0;
    }
    .payment p {
      margin: 6px 0 0;
    }
    .privacy {
      margin: 0 0 16px;
      font-size: 14px;
      color: var(--muted);
    }
    .privacy a,
    astex-checkbox a {
      color: var(--accent);
      text-decoration: underline;
    }
    .error-text {
      margin: 0 0 12px;
      font-weight: 600;
      color: var(--danger);
    }
    .blocked {
      margin-bottom: 16px;
    }
    .skeleton {
      display: grid;
      gap: 18px;
    }
    .bar {
      display: block;
      width: 60%;
      height: 22px;
      background: #eceef2;
      border-radius: 4px;
    }
    .bar.wide {
      width: 100%;
      height: 70px;
    }
    .error {
      display: grid;
      justify-items: start;
      gap: 14px;
    }
    .error p {
      margin: 0;
    }
    .empty {
      padding-block: 50px;
      text-align: center;
    }
    @media (max-width: 760px) {
      .split,
      .form-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class CheckoutPage {
  private readonly basket = inject(BasketStore);
  private readonly session = inject(SessionStore);
  private readonly shop = inject(ShopConfigStore);
  private readonly content = inject(ContentStore);
  private readonly api = inject(CheckoutApi);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly vat = inject(VatModeService);
  private readonly seo = inject(SeoService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly browser = isBrowser();
  private readonly summary = viewChild('summary', { read: ElementRef });

  /** One key per page visit, reused on every retry, so a double click or a lost response never orders twice. */
  private readonly idempotencyKey = this.browser ? newKey() : '';
  private prefillDone = false;

  protected readonly termsRequired = TERMS_REQUIRED;
  protected readonly officeAddress = this.content.text('shared.address');
  protected readonly lines = this.basket.cartLines;
  protected readonly shopConfig = this.shop.config;
  protected readonly busy = signal(false);
  protected readonly formError = signal('');
  protected readonly prefilled = signal(false);
  protected readonly retrying = signal(false);

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [requiredTrimmed, Validators.maxLength(120)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [requiredTrimmed, bgEmail, Validators.maxLength(160)],
    }),
    phone: new FormControl('', { nonNullable: true, validators: [requiredTrimmed, bgPhone] }),
    city: new FormControl('', {
      nonNullable: true,
      validators: [requiredTrimmed, Validators.maxLength(80)],
    }),
    address: new FormControl('', {
      nonNullable: true,
      validators: [requiredTrimmed, Validators.maxLength(200)],
    }),
    delivery_method: new FormControl<DeliveryMethod>('delivery', { nonNullable: true }),
    company: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(160)] }),
    eik: new FormControl('', { nonNullable: true, validators: [profileEik] }),
    notes: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(2000)] }),
    terms_accepted: new FormControl(false, {
      nonNullable: true,
      validators: [Validators.requiredTrue],
    }),
  });

  private readonly methodSignal = signal<DeliveryMethod>('delivery');
  protected readonly method = this.methodSignal.asReadonly();
  protected readonly isPickup = computed(() => this.methodSignal() === 'pickup');

  /** Some line stops the order (unavailable, on request, changed options): the button stays off (rule 12). */
  protected readonly blocked = computed(() => this.lines().some(blocksOrder));

  protected readonly status = computed<'loading' | 'error' | 'empty' | 'ready'>(() => {
    if (this.retrying() || !this.basket.loaded()) return 'loading';
    if (this.basket.loadFailed()) return 'error';
    return this.lines().length === 0 ? 'empty' : 'ready';
  });

  private readonly termsTick = signal(0);
  protected readonly termsInvalid = computed(() => {
    this.termsTick();
    const c = this.form.controls.terms_accepted;
    return c.invalid && (c.touched || c.dirty);
  });

  constructor() {
    this.seo.setRobots('noindex');
    inject(DestroyRef).onDestroy(() => this.seo.setRobots(null));

    this.restoreDraft();
    this.applyAddressRules(this.form.controls.delivery_method.value);

    this.form.controls.delivery_method.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((method) => {
        this.methodSignal.set(method);
        this.applyAddressRules(method);
      });
    this.form.controls.terms_accepted.events
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.termsTick.update((n) => n + 1));

    if (this.browser) {
      this.form.valueChanges
        .pipe(debounceTime(DRAFT_DEBOUNCE_MS), takeUntilDestroyed())
        .subscribe(() => this.saveDraft());
    }

    // Rule 7: once the profile is known, fill what is still empty. The flag keeps it to one time.
    effect(() => {
      const customer = this.session.customer();
      if (!customer || this.prefillDone) return;
      untracked(() => {
        this.prefillDone = true;
        const fields = {
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
          city: customer.city,
          address: customer.address,
          company: customer.company,
          eik: customer.eik,
        } as const;
        let filled = false;
        for (const [key, value] of Object.entries(fields)) {
          const control = this.form.controls[key as keyof typeof fields];
          if (value && !control.value.trim()) {
            control.setValue(value);
            filled = true;
          }
        }
        if (filled) this.prefilled.set(true);
      });
    });
  }

  protected async submit(): Promise<void> {
    if (this.busy() || this.blocked()) return;
    this.formError.set('');

    this.form.markAllAsTouched();
    this.termsTick.update((n) => n + 1);
    if (this.form.invalid) {
      this.focusFirstInvalid();
      return;
    }

    this.busy.set(true);
    try {
      const order = await this.api.place(this.body(), this.idempotencyKey);
      draftStore.clear();
      if (order.confirmation_token) {
        lastOrderStore.save({ number: order.number, token: order.confirmation_token });
      }
      await this.router.navigate(['/porachka/potvardena'], { state: { order } });
      void this.basket.reload();
    } catch (e) {
      await this.fail(e);
    } finally {
      this.busy.set(false);
    }
  }

  protected async retry(): Promise<void> {
    this.retrying.set(true);
    try {
      await this.basket.load();
    } finally {
      this.retrying.set(false);
    }
  }

  private async fail(e: unknown): Promise<void> {
    const error = toApiError(e);

    if (error.status === 422 && error.errors?.['lines']) {
      // Some lines cannot be ordered any more: show the fresh state of the cart next to the notice.
      await this.basket.reload();
      if (!this.blocked()) this.formError.set(error.message);
      afterNextRender(
        () =>
          this.summary()?.nativeElement.scrollIntoView?.({ behavior: 'smooth', block: 'start' }),
        { injector: this.injector },
      );
      return;
    }

    if (error.status === 422 && error.errors) {
      this.formError.set(applyServerErrors(this.form, error));
      this.termsTick.update((n) => n + 1);
      this.focusFirstInvalid();
      return;
    }

    this.toast.show(ERROR_TOAST);
  }

  private body(): CheckoutBody {
    const v = this.form.getRawValue();
    const optional = (text: string) => text.trim() || null;
    return {
      name: v.name.trim(),
      email: v.email.trim(),
      phone: v.phone.trim(),
      city: v.city.trim(),
      address: optional(v.address),
      delivery_method: v.delivery_method,
      company: optional(v.company),
      eik: optional(v.eik.replace(/\s+/g, '')),
      notes: optional(v.notes),
      terms_accepted: v.terms_accepted,
      vat_shown: this.vat.incVat(),
    };
  }

  /** The address is required for delivery only (a deliberate change from the demo, general plan §9.4). */
  private applyAddressRules(method: DeliveryMethod): void {
    const address = this.form.controls.address;
    address.setValidators(
      method === 'delivery'
        ? [requiredTrimmed, Validators.maxLength(200)]
        : [Validators.maxLength(200)],
    );
    address.updateValueAndValidity();
  }

  private focusFirstInvalid(): void {
    afterNextRender(
      () => {
        const root = this.host.nativeElement;
        const el =
          firstInvalidElement(root) ??
          (this.termsInvalid() ? root.querySelector<HTMLElement>('astex-checkbox input') : null);
        el?.focus();
      },
      { injector: this.injector },
    );
  }

  private saveDraft(): void {
    const v = this.form.getRawValue();
    draftStore.save(
      Object.fromEntries(DRAFT_FIELDS.map((k) => [k, v[k]])) as unknown as CheckoutDraft,
    );
  }

  private restoreDraft(): void {
    if (!this.browser) return;
    const draft = draftStore.load();
    if (!draft) return;
    for (const key of DRAFT_FIELDS) {
      const value = draft[key];
      if (value === undefined) continue;
      if (key === 'delivery_method') {
        this.form.controls.delivery_method.setValue(value as DeliveryMethod);
        this.methodSignal.set(value as DeliveryMethod);
      } else {
        this.form.controls[key].setValue(value);
      }
    }
  }
}
