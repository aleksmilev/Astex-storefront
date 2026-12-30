import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BasketStore } from '../../data/basket.store';
import { BasketLine } from '../../data/baskets.api';
import { ax1001Line } from '../../data/basket.testing';
import { VatModeService } from '../../core/vat-mode.service';
import { CartRowComponent } from './cart-row.component';
import { CartTableComponent } from './cart-table.component';

const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim();

function unavailable(id: number, over: Partial<BasketLine> = {}): BasketLine {
  const base = ax1001Line(id, 1);
  return {
    ...base,
    available: false,
    pricing: null,
    unavailable_reason: 'Продуктът не е наличен.',
    product: { ...base.product!, slug: null, image: null },
    ...over,
  };
}

function onRequest(id: number): BasketLine {
  const base = ax1001Line(id, 2);
  return {
    ...base,
    available: false,
    unavailable_reason: 'Продуктът е по заявка. Свържете се с нас за повече информация.',
    product: { ...base.product!, in_stock: false },
  };
}

function setup() {
  const setQty = vi.fn().mockResolvedValue(true);
  const remove = vi.fn().mockResolvedValue(true);
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: BasketStore, useValue: { setQty, remove } }],
  });
  return { setQty, remove };
}

function row(lineValue: BasketLine) {
  const mocks = setup();
  const f = TestBed.createComponent(CartRowComponent);
  f.componentRef.setInput('line', lineValue);
  f.detectChanges();
  document.body.append(f.nativeElement);
  return { f, el: f.nativeElement as HTMLElement, ...mocks };
}

const btn = (el: HTMLElement, label: string) =>
  el.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;

afterEach(() => (document.body.innerHTML = ''));

describe('CartRowComponent', () => {
  it('shows the config instead of the short spec, the real availability and the VAT-aware prices', () => {
    const { el } = row(ax1001Line(1, 5));
    expect(text(el.querySelector('.muted'))).toBe('32 GB / 512 GB SSD');
    expect(text(el.querySelector('.product-brand'))).toBe('Lenovo');
    const stock = el.querySelector('.quick-stock')!;
    expect(text(stock)).toBe('В наличност');
    expect(stock.classList.contains('available')).toBe(true);
    expect(el.querySelector('a.customer-product-name')!.getAttribute('href')).toBe(
      '/produkt/lenovo-thinkpad-e16-gen-2-16-ax-1001',
    );
    // 5 pcs → −3 % tier: 759,00 → 736,23
    expect(text(el.querySelector('.customer-cart-unit strong'))).toBe('736,23 €');
    expect(text(el.querySelector('.customer-cart-unit small'))).toBe('без ДДС');
    expect(text(el.querySelector('.customer-cart-price strong'))).toBe('3 681,15 €');
  });

  it('uses the short spec when there is no config, and follows the VAT switch', () => {
    const l = { ...ax1001Line(1, 1), config: '' };
    const { f, el } = row(l);
    expect(text(el.querySelector('.muted'))).toBe('Core Ultra 5 125U');
    TestBed.inject(VatModeService).toggle(true);
    f.detectChanges();
    expect(text(el.querySelector('.customer-cart-unit strong'))).toBe('910,80 €');
    expect(text(el.querySelector('.customer-cart-unit small'))).toBe('с ДДС');
    TestBed.inject(VatModeService).toggle(false);
  });

  it('disables − at 1', () => {
    const { el } = row(ax1001Line(1, 1));
    expect(btn(el, 'Намали количеството').disabled).toBe(true);
    expect(btn(el, 'Увеличи количеството').disabled).toBe(false);
  });

  it('disables + at the maximum', () => {
    const { el } = row(ax1001Line(2, 999));
    expect(btn(el, 'Увеличи количеството').disabled).toBe(true);
  });

  it('+ asks the store for qty + 1, disables the controls and marks the row busy meanwhile', async () => {
    const { f, el, setQty } = row(ax1001Line(7, 4));
    let release!: () => void;
    setQty.mockReturnValue(new Promise<boolean>((r) => (release = () => r(true))));

    btn(el, 'Увеличи количеството').click();
    f.detectChanges();
    expect(setQty).toHaveBeenCalledWith('cart', 7, 5);
    expect(el.getAttribute('aria-busy')).toBe('true');
    expect(btn(el, 'Увеличи количеството').disabled).toBe(true);
    expect(btn(el, 'Намали количеството').disabled).toBe(true);

    release();
    await f.whenStable();
    f.detectChanges();
    expect(el.getAttribute('aria-busy')).toBeNull();
    expect(btn(el, 'Увеличи количеството').disabled).toBe(false);
  });

  it('keeps focus on + after repeated presses', async () => {
    const { f, el, setQty } = row(ax1001Line(1, 3));
    setQty.mockImplementation(async (_k: string, _id: number, qty: number) => {
      f.componentRef.setInput('line', ax1001Line(1, qty));
    });
    const plus = btn(el, 'Увеличи количеството');
    plus.focus();
    plus.click();
    await f.whenStable();
    f.detectChanges();
    f.detectChanges();
    expect(document.activeElement).toBe(btn(el, 'Увеличи количеството'));
  });

  it('moves focus to + when − becomes disabled at 1', async () => {
    const { f, el, setQty } = row(ax1001Line(1, 2));
    setQty.mockImplementation(async () => f.componentRef.setInput('line', ax1001Line(1, 1)));
    const minus = btn(el, 'Намали количеството');
    minus.focus();
    minus.click();
    await f.whenStable();
    f.detectChanges();
    f.detectChanges();
    expect(btn(el, 'Намали количеството').disabled).toBe(true);
    expect(document.activeElement).toBe(btn(el, 'Увеличи количеството'));
  });

  it('keeps focus on − while it stays enabled', async () => {
    const { f, el, setQty } = row(ax1001Line(1, 4));
    setQty.mockImplementation(async () => f.componentRef.setInput('line', ax1001Line(1, 3)));
    const minus = btn(el, 'Намали количеството');
    minus.focus();
    minus.click();
    await f.whenStable();
    f.detectChanges();
    f.detectChanges();
    expect(document.activeElement).toBe(btn(el, 'Намали количеството'));
  });

  it('shows an unavailable line with its message, no prices and no qty controls', () => {
    const { el } = row(unavailable(3));
    expect(text(el.querySelector('.customer-product-name'))).toBe('Lenovo ThinkPad E16 Gen 2 16"');
    expect(el.querySelector('a.customer-product-name')).toBeNull();
    expect(text(el.querySelector('.muted'))).toBe('Продуктът не е наличен.');
    expect(el.querySelector('.customer-cart-unit')).toBeNull();
    expect(el.querySelector('.qty')).toBeNull();
    expect(el.querySelector('.customer-cart-price strong')).toBeNull();
    expect(el.querySelector('.quick-stock')).toBeNull();
    const remove = el.querySelector('.customer-remove')!;
    expect(text(remove)).toBe('Премахни');
    expect(remove.getAttribute('aria-label')).toBe('Премахни AX-1001');
  });

  it('falls back to «Продукт» when the product is gone completely', () => {
    const { el } = row(unavailable(3, { product: null }));
    expect(text(el.querySelector('.customer-product-name'))).toBe('Продукт');
    expect(el.querySelector('.customer-remove')!.getAttribute('aria-label')).toBe(
      'Премахни Продукт',
    );
  });

  it('shows «По заявка», the note and the prices for a line that went on request', () => {
    const { el } = row(onRequest(4));
    const stock = el.querySelector('.quick-stock')!;
    expect(text(stock)).toBe('По заявка');
    expect(stock.classList.contains('available')).toBe(false);
    expect(text(el.querySelector('.note'))).toBe(
      'Продуктът е по заявка и не може да бъде поръчан. Премахнете го или го добавете в запитване за оферта.',
    );
    expect(el.querySelector('.customer-cart-unit')).not.toBeNull();
    expect(el.querySelector('.qty')).not.toBeNull();
    expect(el.querySelector('.customer-remove')!.getAttribute('aria-label')).toBe(
      'Премахни Lenovo ThinkPad E16 Gen 2 16"',
    );
  });

  it('emits remove when «Премахни» is pressed', () => {
    const { f, el } = row(ax1001Line(1, 1));
    let n = 0;
    f.componentInstance.remove.subscribe(() => n++);
    el.querySelector<HTMLButtonElement>('.customer-remove')!.click();
    expect(n).toBe(1);
  });
});

describe('CartTableComponent', () => {
  function table(lines: BasketLine[]) {
    const mocks = setup();
    const f: ComponentFixture<CartTableComponent> = TestBed.createComponent(CartTableComponent);
    f.componentRef.setInput('lines', lines);
    f.detectChanges();
    document.body.append(f.nativeElement);
    const last = vi.fn();
    f.componentInstance.lastRemoved.subscribe(last);
    const removes = () => [
      ...(f.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.customer-remove'),
    ];
    return { f, last, removes, ...mocks };
  }

  it('renders the head and one row per line', () => {
    const { f } = table([ax1001Line(1, 1), ax1001Line(2, 2)]);
    const el = f.nativeElement as HTMLElement;
    expect([...el.querySelectorAll('.head span')].map(text)).toEqual([
      'Продукт',
      'Ед. цена',
      'Количество',
      'Общо',
    ]);
    expect(el.querySelectorAll('astex-cart-row').length).toBe(2);
  });

  it('announces a confirmed quantity change in a status region', async () => {
    const { f } = table([ax1001Line(1, 2)]);
    const el = f.nativeElement as HTMLElement;
    const region = el.querySelector('[role="status"]')!;
    expect(region.textContent).toBe('');
    el.querySelector<HTMLButtonElement>('button[aria-label="Увеличи количеството"]')!.click();
    await f.whenStable();
    f.detectChanges();
    expect(region.textContent).toBe('Количеството е променено на 3.');
  });

  it('does not announce a change the store refused', async () => {
    const { f, setQty } = table([ax1001Line(1, 2)]);
    setQty.mockResolvedValue(false);
    const el = f.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('button[aria-label="Увеличи количеството"]')!.click();
    await f.whenStable();
    f.detectChanges();
    expect(el.querySelector('[role="status"]')!.textContent).toBe('');
  });

  it("removes through the store and focuses the next row's «Премахни»", async () => {
    const { f, removes, remove } = table([ax1001Line(1, 1), ax1001Line(2, 1), ax1001Line(3, 1)]);
    const buttons = removes();
    buttons[1].focus();
    buttons[1].click();
    await f.whenStable();
    f.detectChanges();
    expect(remove).toHaveBeenCalledWith('cart', 2);
    expect(document.activeElement).toBe(buttons[2]);
  });

  it('focuses the previous row when the last row is removed', async () => {
    const { f, removes } = table([ax1001Line(1, 1), ax1001Line(2, 1)]);
    const buttons = removes();
    buttons[1].click();
    await f.whenStable();
    f.detectChanges();
    expect(document.activeElement).toBe(buttons[0]);
  });

  it('announces lastRemoved when no row is left to focus', async () => {
    const { f, removes, last, remove } = table([unavailable(1)]);
    removes()[0].click();
    await f.whenStable();
    f.detectChanges();
    expect(remove).toHaveBeenCalledWith('cart', 1);
    expect(last).toHaveBeenCalledTimes(1);
  });
});
