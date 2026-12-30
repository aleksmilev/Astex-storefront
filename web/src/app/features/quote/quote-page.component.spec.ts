import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiError } from '../../core/api/api.service';
import { InquiryApi } from '../../core/api/inquiry-api.service';
import { ShopConfigStore } from '../../core/pricing/shop-config.store';
import { SeoService } from '../../core/seo/seo.service';
import { totalsOf } from '../../data/basket.math';
import { BasketStore, EMPTY_BASKETS } from '../../data/basket.store';
import { BasketLine } from '../../data/baskets.api';
import { SHOP_CONFIG, ax1001Line } from '../../data/basket.testing';
import { QUOTE_DRAFT_KEY } from './quote-form.component';
import { QuotePage } from './quote-page.component';

const onRequest = (id: number): BasketLine => ({
  ...ax1001Line(id, 1),
  pricing: null,
  config: '',
});

const pack = (id: number): BasketLine => ({
  ...ax1001Line(id, 1),
  type: 'pack',
  product: null,
  pack: { id: 1, slug: 'start', title: 'Старт' } as never,
  pricing: null,
  config: '',
});

function setup(lines: BasketLine[]) {
  const quoteLines = signal(lines);
  const reload = vi.fn().mockResolvedValue(undefined);
  const submitQuote = vi.fn();
  const setRobots = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: BasketStore,
        useValue: {
          quoteLines,
          quote: computed(() => ({
            ...EMPTY_BASKETS.quote,
            items: quoteLines(),
            totals: { ...totalsOf(quoteLines(), SHOP_CONFIG), count: quoteLines().length },
          })),
          loaded: signal(true),
          loadFailed: signal(false),
          load: vi.fn(),
          reload,
          setQty: vi.fn(),
          remove: vi.fn(),
          state: signal(EMPTY_BASKETS),
          pendingFavorites: signal(new Map()),
        },
      },
      { provide: ShopConfigStore, useValue: { config: signal(SHOP_CONFIG) } },
      { provide: InquiryApi, useValue: { submitQuote } },
      { provide: SeoService, useValue: { setRobots } },
    ],
  });
  const f = TestBed.createComponent(QuotePage);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  return { f, el, quoteLines, reload, submitQuote, setRobots };
}

function type(el: HTMLElement, selector: string, value: string): void {
  const input = el.querySelector<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function fillContact(el: HTMLElement, phone = '+359 888 123 456'): void {
  type(el, '[formcontrolname=name]', 'Иван Петров');
  type(el, '[formcontrolname=email]', 'ivan@example.com');
  type(el, '[formcontrolname=phone]', phone);
}

const submit = async (
  f: { detectChanges(): void; whenStable(): Promise<unknown> },
  el: HTMLElement,
) => {
  el.querySelector<HTMLFormElement>('#quote-form')!.dispatchEvent(new Event('submit'));
  await f.whenStable();
  f.detectChanges();
};

describe('QuotePage', () => {
  beforeEach(() => sessionStorage.clear());

  it('shows a row per line with the plural heading and is noindex', () => {
    const { el, setRobots } = setup([onRequest(1), pack(2)]);
    expect(el.querySelectorAll('astex-basket-item-row').length).toBe(2);
    expect(el.querySelector('astex-quote-list h2')!.textContent).toBe('2 продукта');
    expect(setRobots).toHaveBeenCalledWith('noindex');
  });

  it('shows the empty panel and a required message when the list is empty', () => {
    const { el } = setup([]);
    expect(el.querySelector('astex-quote-list h2')!.textContent).toBe('Списъкът е празен');
    expect(el.textContent).toContain('Какво ви е необходимо? (задължително)');
  });

  it('makes the message optional while the list has items, live', () => {
    const { f, el, quoteLines } = setup([]);
    quoteLines.set([onRequest(1)]);
    f.detectChanges();
    expect(el.textContent).toContain('Какво ви е необходимо? (по избор)');
  });

  it('does not send an empty request and shows inline errors', async () => {
    const { f, el, submitQuote } = setup([]);
    fillContact(el, 'abc');
    await submit(f, el);
    expect(submitQuote).not.toHaveBeenCalled();
    expect(el.querySelectorAll('[role=alert], .error').length).toBeGreaterThan(0);
  });

  it('restores and saves the draft', () => {
    sessionStorage.setItem(
      QUOTE_DRAFT_KEY,
      JSON.stringify({ name: 'Мария', message: 'Здравейте' }),
    );
    const { el } = setup([onRequest(1)]);
    expect(el.querySelector<HTMLInputElement>('[formcontrolname=name]')!.value).toBe('Мария');
    type(el, '[formcontrolname=company]', 'Фирма ООД');
    expect(JSON.parse(sessionStorage.getItem(QUOTE_DRAFT_KEY)!).company).toBe('Фирма ООД');
  });

  it('maps 422 errors onto the controls', async () => {
    const { f, el, submitQuote } = setup([onRequest(1)]);
    submitQuote.mockRejectedValue(new ApiError(422, 'x', { email: ['Имейлът е невалиден.'] }));
    fillContact(el);
    await submit(f, el);
    expect(el.textContent).toContain('Имейлът е невалиден.');
    expect(el.querySelector('astex-confirmation-panel')).toBeNull();
  });

  it('shows a form-level message on 429', async () => {
    const { f, el, submitQuote } = setup([onRequest(1)]);
    submitQuote.mockRejectedValue(
      new ApiError(429, 'Твърде много опити. Опитайте отново по-късно.'),
    );
    fillContact(el);
    await submit(f, el);
    expect(el.querySelector('.form-error')!.textContent).toContain('Твърде много опити');
  });

  it('shows the confirmation with the number, reloads the store and clears the draft', async () => {
    const { f, el, submitQuote, reload } = setup([onRequest(1)]);
    submitQuote.mockResolvedValue({ number: 'RQ-1234567', kind: 'quote' });
    fillContact(el);
    await submit(f, el);

    const panel = el.querySelector('astex-confirmation-panel')!;
    expect(panel.querySelector('h2')!.textContent).toBe('Запитването е прието');
    expect(panel.textContent).toContain('Номер: RQ-1234567');
    expect(panel.textContent).toContain('Ще се свържем с вас до 1 работен ден.');
    expect(panel.textContent).not.toContain('RQ-2');
    expect(reload).toHaveBeenCalled();
    expect(sessionStorage.getItem(QUOTE_DRAFT_KEY)).toBeNull();
    expect(submitQuote.mock.calls[0][0]).toMatchObject({ email: 'ivan@example.com', website: '' });
  });
});
