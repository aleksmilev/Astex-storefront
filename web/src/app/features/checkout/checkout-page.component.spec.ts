import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ApiError } from '../../core/api/api.service';
import { CheckoutApi } from '../../core/api/checkout-api.service';
import { ShopConfigStore } from '../../core/pricing/shop-config.store';
import { SeoService } from '../../core/seo/seo.service';
import { ToastService } from '../../core/toast/toast.service';
import { VatModeService } from '../../core/vat-mode.service';
import { BasketStore } from '../../data/basket.store';
import { BasketLine } from '../../data/baskets.api';
import { SHOP_CONFIG, ax1001Line } from '../../data/basket.testing';
import { ContentStore } from '../../data/content.store';
import { Me } from '../../data/session.model';
import { SessionStore } from '../../data/session.store';
import { CHECKOUT_DRAFT_KEY, LAST_ORDER_KEY } from './checkout-storage';
import { CheckoutPage } from './checkout-page.component';

const ORDER = {
  number: 'AX-1234567',
  email: 'ivan@example.bg',
  confirmation_token: 'tok',
} as never;

const onRequest = (): BasketLine => ({
  ...ax1001Line(2, 1),
  available: false,
  unavailable_reason: 'Продуктът е по заявка. Свържете се с нас за повече информация.',
  product: { ...ax1001Line(2, 1).product!, in_stock: false },
});

function setup(lines: BasketLine[] = [ax1001Line(1, 1)], customer: Me | null = null) {
  const cartLines = signal(lines);
  const reload = vi.fn().mockResolvedValue(undefined);
  const place = vi.fn().mockResolvedValue(ORDER);
  const show = vi.fn();
  const customerSignal = signal<Me | null>(customer);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: BasketStore,
        useValue: {
          cartLines,
          loaded: signal(true),
          loadFailed: signal(false),
          load: vi.fn(),
          reload,
          setQty: vi.fn(),
          remove: vi.fn(),
        },
      },
      { provide: SessionStore, useValue: { customer: customerSignal } },
      { provide: ShopConfigStore, useValue: { config: signal(SHOP_CONFIG) } },
      { provide: ContentStore, useValue: { text: () => signal('София, Бизнес парк, сграда 7') } },
      { provide: CheckoutApi, useValue: { place } },
      { provide: ToastService, useValue: { show } },
      { provide: SeoService, useValue: { setRobots: vi.fn() } },
      { provide: VatModeService, useValue: { incVat: () => true } },
    ],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const f = TestBed.createComponent(CheckoutPage);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  return { f, el, cartLines, reload, place, show, navigate, customerSignal };
}

function type(el: HTMLElement, name: string, value: string): void {
  const input = el.querySelector<HTMLInputElement>(`[formcontrolname=${name}]`)!;
  input.value = value;
  input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input'));
}

function fillValid(el: HTMLElement, delivery: 'delivery' | 'pickup' = 'delivery'): void {
  type(el, 'name', 'Иван Петров');
  type(el, 'email', 'ivan@example.bg');
  type(el, 'phone', '+359 88 123 4567');
  type(el, 'city', 'София');
  if (delivery === 'delivery') type(el, 'address', 'бул. Витоша 10');
  type(el, 'delivery_method', delivery);
  const terms = el.querySelector<HTMLInputElement>('astex-checkbox input')!;
  terms.checked = true;
  terms.dispatchEvent(new Event('change'));
}

const submit = async (
  f: { detectChanges(): void; whenStable(): Promise<unknown> },
  el: HTMLElement,
) => {
  el.querySelector<HTMLFormElement>('#checkout-form')!.dispatchEvent(new Event('submit'));
  await f.whenStable();
  f.detectChanges();
};

describe('CheckoutPage', () => {
  beforeEach(() => sessionStorage.clear());

  it('shows the form, the steps and the summary with VAT-inclusive totals', () => {
    const { el } = setup();

    expect(el.querySelector('h2')!.textContent).toBe('Данни за фактура и доставка');
    expect(el.querySelector('astex-checkout-steps .current')!.textContent).toContain(
      'Данни за доставка',
    );
    expect(el.querySelector('astex-checkout-summary')!.textContent).toContain('Общо с ДДС');
    expect(el.textContent).toContain('5,90 € без ДДС (7,08 € с ДДС)');
    expect(el.textContent).toContain('Потвърди поръчката');
    expect(el.textContent).not.toMatch(/демо/i);
  });

  it('shows the empty panel for an empty cart', () => {
    const { el } = setup([]);

    expect(el.querySelector('.empty h2')!.textContent).toBe('Количката е празна');
    expect(el.querySelector('.empty a')!.getAttribute('href')).toBe('/katalog');
    expect(el.querySelector('form')).toBeNull();
  });

  it('requires the address only for delivery', () => {
    const { f, el } = setup();
    fillValid(el, 'delivery');
    type(el, 'address', '');
    f.detectChanges();
    expect(f.componentInstance['form'].controls.address.valid).toBe(false);

    type(el, 'delivery_method', 'pickup');
    f.detectChanges();
    expect(f.componentInstance['form'].controls.address.valid).toBe(true);
    expect(el.textContent).toContain('Адрес за доставка (по избор)');
    expect(el.textContent).toContain('Безплатно – вземане от офис');
    expect(el.textContent).toContain('Ще ви се обадим, когато поръчката е готова за вземане');
    expect(el.querySelector('[data-cms-group="shared.footer"]')!.textContent).toBe(
      'София, Бизнес парк, сграда 7',
    );
  });

  it('does not send an invalid form and requires the terms', async () => {
    const { f, el, place } = setup();
    fillValid(el);
    const terms = el.querySelector<HTMLInputElement>('astex-checkbox input')!;
    terms.checked = false;
    terms.dispatchEvent(new Event('change'));

    await submit(f, el);

    expect(place).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Трябва да приемете общите условия.');
  });

  it('rejects a bad ЕИК on the client', async () => {
    const { f, el, place } = setup();
    fillValid(el);
    type(el, 'eik', '12345');

    await submit(f, el);

    expect(place).not.toHaveBeenCalled();
    expect(el.textContent).toContain('ЕИК трябва да съдържа 9 или 13 цифри.');
  });

  it('places the order with one idempotency key, clears the draft and goes to the confirmation', async () => {
    const { f, el, place, navigate, reload } = setup();
    fillValid(el);
    type(el, 'eik', '123 456 789');
    sessionStorage.setItem(CHECKOUT_DRAFT_KEY, '{}');

    await submit(f, el);

    expect(place).toHaveBeenCalledTimes(1);
    const [body, key] = place.mock.calls[0];
    expect(body).toMatchObject({
      name: 'Иван Петров',
      delivery_method: 'delivery',
      address: 'бул. Витоша 10',
      company: null,
      eik: '123456789',
      terms_accepted: true,
      vat_shown: true,
    });
    expect(key).toMatch(/^[0-9a-f-]{36}$/);
    expect(sessionStorage.getItem(CHECKOUT_DRAFT_KEY)).toBeNull();
    expect(JSON.parse(sessionStorage.getItem(LAST_ORDER_KEY)!)).toEqual({
      number: 'AX-1234567',
      token: 'tok',
    });
    expect(navigate).toHaveBeenCalledWith(['/porachka/potvardena'], { state: { order: ORDER } });
    expect(reload).toHaveBeenCalled();

    // A retry after a failure would reuse the key.
    place.mockRejectedValueOnce(new ApiError(0, 'x'));
    await submit(f, el);
    expect(place.mock.calls[1][1]).toBe(key);
  });

  it('keeps the button off while sending', async () => {
    const { f, el, place } = setup();
    fillValid(el);
    let finish!: (v: unknown) => void;
    place.mockReturnValue(new Promise((r) => (finish = r)));

    el.querySelector<HTMLFormElement>('#checkout-form')!.dispatchEvent(new Event('submit'));
    f.detectChanges();
    const button = el.querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Изпращане…');

    finish(ORDER);
    await f.whenStable();
  });

  it('flags unavailable lines, blocks the button and shows the notice', () => {
    const { el } = setup([ax1001Line(1, 1), onRequest()]);

    expect(el.textContent).toContain(
      'Продуктът е по заявка и не може да бъде поръчан. Премахнете го или го добавете в запитване за оферта.',
    );
    expect(el.textContent).toContain('Премахнете недостъпните продукти, за да продължите.');
    expect(el.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled).toBe(true);
  });

  it('on a 422 with lines reloads the cart and keeps the form', async () => {
    const { f, el, place, reload, cartLines } = setup();
    fillValid(el);
    place.mockRejectedValue(
      new ApiError(422, 'Някои продукти не могат да бъдат поръчани.', {
        lines: [{ basket_item_id: 1, reason: 'on_request' }] as never,
      }),
    );
    reload.mockImplementation(async () => cartLines.set([onRequest()]));

    await submit(f, el);

    expect(reload).toHaveBeenCalled();
    expect(el.textContent).toContain('Премахнете недостъпните продукти');
    expect(f.componentInstance['form'].controls.name.value).toBe('Иван Петров');
  });

  it('maps server field errors and toasts anything else', async () => {
    const { f, el, place, show } = setup();
    fillValid(el);
    place.mockRejectedValueOnce(new ApiError(422, 'x', { phone: ['Въведете валиден телефон.'] }));
    await submit(f, el);
    expect(el.textContent).toContain('Въведете валиден телефон.');

    type(el, 'phone', '+359 88 123 4567');
    place.mockRejectedValueOnce(new ApiError(429, 'Твърде много опити.'));
    await submit(f, el);
    expect(show).toHaveBeenCalledWith('Възникна грешка. Опитайте отново.');
  });

  it('prefills only empty fields from the signed-in profile and says so', () => {
    const { f, el, customerSignal } = setup();
    type(el, 'city', 'Варна');

    customerSignal.set({
      name: 'Мария Георгиева',
      email: 'maria@example.bg',
      phone: '0888 123 456',
      city: 'София',
      address: 'ул. Роза 5',
      company: 'Алфа ЕООД',
      eik: '123456789',
    } as Me);
    f.detectChanges();

    const v = f.componentInstance['form'].getRawValue();
    expect(v.name).toBe('Мария Георгиева');
    expect(v.city).toBe('Варна');
    expect(v.company).toBe('Алфа ЕООД');
    expect(el.textContent).toContain('Данните са попълнени от профила ви.');
    expect(el.querySelector('.prefill a')!.getAttribute('href')).toBe('/profil/danni');
  });

  it('restores the draft without the terms checkbox', () => {
    sessionStorage.setItem(
      CHECKOUT_DRAFT_KEY,
      JSON.stringify({
        name: 'Иван',
        city: 'Пловдив',
        delivery_method: 'pickup',
        terms_accepted: true,
      }),
    );

    const { f } = setup();

    const form = f.componentInstance['form'];
    expect(form.controls.name.value).toBe('Иван');
    expect(form.controls.delivery_method.value).toBe('pickup');
    expect(form.controls.terms_accepted.value).toBe(false);
  });

  it('saves the draft while typing', async () => {
    vi.useFakeTimers();
    try {
      const { el } = setup();
      type(el, 'name', 'Петър');
      vi.advanceTimersByTime(400);

      expect(JSON.parse(sessionStorage.getItem(CHECKOUT_DRAFT_KEY)!)).toMatchObject({
        name: 'Петър',
      });
      expect(sessionStorage.getItem(CHECKOUT_DRAFT_KEY)).not.toContain('terms');
    } finally {
      vi.useRealTimers();
    }
  });
});
