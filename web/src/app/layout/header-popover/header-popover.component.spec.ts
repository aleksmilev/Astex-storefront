import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { VatModeService } from '../../core/vat-mode.service';
import { BasketStore } from '../../data/basket.store';
import { SHOP_CONFIG, eventually } from '../../data/basket.testing';
import { BasketsState } from '../../data/baskets.api';
import { HeaderActionsComponent } from '../header/header-actions.component';
import { HeaderUiService } from '../header-ui.service';
import { HeaderPopoverComponent } from './header-popover.component';

@Component({
  selector: 'astex-test-host',
  imports: [HeaderActionsComponent, HeaderPopoverComponent],
  template: '<astex-header-actions /><astex-header-popover />',
})
class HostComponent {}

@Component({ selector: 'astex-test-page', template: 'x' })
class PageComponent {}

const money = (ex: number) => ({ ex_vat: ex, inc_vat: Math.round(ex * 1.2) });

function line(id: number, qty: number) {
  return {
    id,
    type: 'product' as const,
    product: {
      id: 1,
      sku: 'AX-1001',
      slug: 'lenovo-ax-1001',
      name: 'Lenovo ThinkPad',
      brand: 'Lenovo',
      short_spec: 'Core Ultra 5',
      in_stock: true,
      image: { thumb: '/t.webp', alt: 'Lenovo' },
    },
    pack: null,
    qty,
    choice_ids: [],
    options: [],
    config: '',
    options_changed: false,
    available: true,
    unavailable_reason: null,
    pricing: {
      unit_base: money(10000),
      tier_factor_bp: 10000,
      unit: money(10000),
      line: money(10000 * qty),
    },
  };
}

function state(qty: number): BasketsState {
  const items = qty ? [line(5, qty)] : [];
  return {
    cart: {
      kind: 'cart',
      items,
      totals: {
        count: qty,
        subtotal: { ex_vat: 10000 * qty },
        vat: { ex_vat: 2000 * qty },
        total: { inc_vat: 12000 * qty },
      },
    },
    quote: {
      kind: 'quote',
      items: [],
      totals: { count: 0, subtotal: { ex_vat: 0 }, vat: { ex_vat: 0 }, total: { inc_vat: 0 } },
    },
    favorites: {
      items: [
        {
          id: 7,
          sku: 'AX-1007',
          slug: 'mouse-ax-1007',
          name: 'Мишка',
          brand: null,
          category: { name: 'Периферия', slug: 'p' },
          short_spec: '',
          in_stock: false,
          price: { selling: money(5000), regular: null, promo: false, badge: null },
          has_options: false,
          image: null,
        },
      ],
      count: 1,
    },
  };
}

async function setup(qty = 2) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: '**', component: PageComponent }]),
      provideHttpClient(),
      provideHttpClientTesting(),
    ],
  });
  const ctrl = TestBed.inject(HttpTestingController);
  const basket = TestBed.inject(BasketStore);
  const loading = basket.load();
  ctrl.expectOne('/api/shop-config').flush(SHOP_CONFIG);
  (await eventually(() => ctrl.expectOne('/api/baskets'))).flush(state(qty));
  await loading;

  const fixture = TestBed.createComponent(HostComponent);
  document.body.append(fixture.nativeElement);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const action = (kind: string) => el.querySelector<HTMLAnchorElement>(`[data-preview="${kind}"]`)!;
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  return { fixture, el, ctrl, action, settle, basket };
}

describe('HeaderPopoverComponent', () => {
  afterEach(() => {
    document.body.replaceChildren();
    document.cookie = 'astex_vat=0; Path=/';
  });
  beforeEach(() => {
    document.cookie = 'astex_vat=0; Path=/';
  });

  it('opens the mini cart under the cart action with the title and subtitle', async () => {
    const { el, action, settle } = await setup(2);
    action('cart').click();
    await settle();
    const dialog = el.querySelector('#header-preview')!;
    expect(dialog.getAttribute('role')).toBe('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('false');
    expect(dialog.querySelector('h2')!.textContent).toBe('Вашата количка');
    expect(dialog.querySelector('.heading p')!.textContent).toBe('2 продукта');
    expect(action('cart').getAttribute('aria-expanded')).toBe('true');
    expect(dialog.textContent).toContain('Lenovo ThinkPad');
    expect(dialog.textContent).toContain('Общо без ДДС');
    expect(dialog.textContent).toContain('200,00 €');
    expect(dialog.querySelector('a[href="/porachka"]')!.textContent).toContain(
      'Продължи към поръчка',
    );
    expect(dialog.querySelector('a[href="/kolichka"]')!.textContent).toContain('Виж количката');
  });

  it('the cart total follows the VAT mode', async () => {
    const { el, action, settle } = await setup(2);
    action('cart').click();
    await settle();
    TestBed.inject(VatModeService).toggle(true);
    await settle();
    const text = el.querySelector('#header-preview')!.textContent!;
    expect(text).toContain('Общо с ДДС');
    expect(text).toContain('240,00 €');
  });

  it('shows the cart empty state', async () => {
    const { el, action, settle } = await setup(0);
    action('cart').click();
    await settle();
    const dialog = el.querySelector('#header-preview')!;
    expect(dialog.textContent).toContain('Количката е празна');
    expect(dialog.textContent).toContain('Добавете необходимото оборудване от каталога.');
    expect(dialog.querySelector('a[href="/katalog"]')!.textContent).toContain('Към каталога');
    expect(dialog.querySelector('a[href="/kolichka"]')).not.toBeNull();
  });

  it('"−" at qty 1 removes the line, otherwise lowers the qty', async () => {
    const { el, action, settle, basket, ctrl } = await setup(1);
    const spy = vi.spyOn(basket, 'remove').mockResolvedValue(true);
    const setQty = vi.spyOn(basket, 'setQty').mockResolvedValue(true);
    action('cart').click();
    await settle();
    el.querySelector<HTMLButtonElement>('button[aria-label="Намали количеството"]')!.click();
    expect(spy).toHaveBeenCalledWith('cart', 5);
    expect(setQty).not.toHaveBeenCalled();
    el.querySelector<HTMLButtonElement>('button[aria-label="Увеличи количеството"]')!.click();
    expect(setQty).toHaveBeenCalledWith('cart', 5, 2);
    ctrl.verify();
  });

  it('shows favorites with the remove button and the empty state', async () => {
    const { el, action, settle } = await setup(1);
    action('favorites').click();
    await settle();
    const dialog = el.querySelector('#header-preview')!;
    expect(dialog.querySelector('h2')!.textContent).toBe('Любими продукти');
    expect(dialog.querySelector('.heading p')!.textContent).toBe('1 запазен продукт');
    expect(dialog.textContent).toContain('Мишка');
    expect(dialog.textContent).toContain('По заявка');
    expect(dialog.textContent).toContain('50,00 €');
    expect(dialog.querySelector('button[aria-label="Премахни от любими"]')).not.toBeNull();
    expect(dialog.querySelector('a[href="/lyubimi"]')!.textContent).toContain('Виж всички любими');
  });

  it('the favorites empty state', async () => {
    const { el, action, settle, basket } = await setup(1);
    (basket as unknown as { current: { set(v: BasketsState): void } }).current.set({
      ...state(1),
      favorites: { items: [], count: 0 },
    });
    action('favorites').click();
    await settle();
    const text = el.querySelector('#header-preview')!.textContent!;
    expect(text).toContain('Нямате запазени продукти');
    expect(text).toContain('Изберете сърцето до продукт, за да го запазите тук.');
  });

  it('the guest account body: form, links, and quick login without the password in the URL', async () => {
    const { el, action, settle } = await setup(1);
    action('account').click();
    await settle();
    const dialog = el.querySelector('#header-preview')!;
    expect(dialog.querySelector('h2')!.textContent).toBe('Вход');
    expect(dialog.querySelector('.heading p')!.textContent).toBe('Клиентски профил');
    expect(dialog.textContent).toContain('Вашето ИТ оборудване на едно място.');
    expect(dialog.querySelector('a[href="/zabravena-parola"]')!.textContent).toBe(
      'Забравена парола?',
    );
    expect(dialog.querySelector('a[href="/registratsia"]')).not.toBeNull();
    expect(dialog.querySelector('a[href="/vhod"]')!.textContent).toBe('Към страницата за вход');
    expect(dialog.textContent).not.toContain('Демонстрационен');

    dialog.querySelector<HTMLInputElement>('input[name="email"]')!.value = 'a@b.bg';
    dialog.querySelector<HTMLInputElement>('input[name="password"]')!.value = 'secret-pass';
    dialog.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await new Promise((r) => setTimeout(r));
    const url = TestBed.inject(Router).url;
    expect(url).toBe('/vhod?email=a@b.bg');
    expect(url).not.toContain('secret');
  });

  it('a plain click toggles, a modifier click does not open', async () => {
    const { el, action, settle } = await setup(1);
    action('cart').dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }),
    );
    await settle();
    expect(el.querySelector('#header-preview')).toBeNull();
    action('cart').click();
    await settle();
    expect(el.querySelector('#header-preview')).not.toBeNull();
    action('cart').click();
    await settle();
    expect(el.querySelector('#header-preview')).toBeNull();
    expect(document.activeElement).toBe(action('cart'));
  });

  it('closes on Esc (focus returns), on the × button and on an outside click', async () => {
    const { el, action, settle } = await setup(1);
    const open = async (kind: string) => {
      action(kind).click();
      await settle();
    };
    await open('cart');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle();
    expect(el.querySelector('#header-preview')).toBeNull();
    expect(document.activeElement).toBe(action('cart'));

    await open('cart');
    el.querySelector<HTMLButtonElement>('button[aria-label="Затвори"]')!.click();
    await settle();
    expect(el.querySelector('#header-preview')).toBeNull();

    await open('cart');
    document.body.click();
    await settle();
    expect(el.querySelector('#header-preview')).toBeNull();
  });

  it('switching to another action keeps one popover open; menu and popover exclude each other', async () => {
    const { el, action, settle } = await setup(1);
    action('cart').click();
    await settle();
    action('favorites').click();
    await settle();
    expect(el.querySelectorAll('#header-preview').length).toBe(1);
    expect(el.querySelector('#header-preview h2')!.textContent).toBe('Любими продукти');
    TestBed.inject(HeaderUiService).openMenu();
    await settle();
    expect(el.querySelector('#header-preview')).toBeNull();
  });

  it('closes when the route changes', async () => {
    const { el, action, settle } = await setup(1);
    action('cart').click();
    await settle();
    await TestBed.inject(Router).navigateByUrl('/x');
    await settle();
    expect(el.querySelector('#header-preview')).toBeNull();
  });
});
