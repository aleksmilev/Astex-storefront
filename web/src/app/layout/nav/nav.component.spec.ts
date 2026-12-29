import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MenuStore } from '../../data/menu.store';
import { VatModeService } from '../../core/vat-mode.service';
import { HeaderUiService } from '../header-ui.service';
import { NavComponent } from './nav.component';

@Component({ selector: 'astex-test-page', template: 'x' })
class PageComponent {}

const GROUPS = [
  {
    id: 1,
    name: 'Компютри и периферия',
    categories: [
      {
        name: 'Лаптопи',
        slug: 'laptopi',
        kind: 'listing',
        path: '/katalog/laptopi',
        product_count: 9,
      },
    ],
  },
  {
    id: 3,
    name: 'Софтуер и услуги',
    categories: [
      {
        name: 'Изработка на сайтове',
        slug: 'izrabotka-na-saitove',
        kind: 'page',
        path: '/izrabotka-na-saitove',
        product_count: 0,
      },
    ],
  },
];

async function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'promotsii', component: PageComponent },
        { path: 'katalog/laptopi', component: PageComponent },
        { path: '**', component: PageComponent },
      ]),
      provideHttpClient(),
      provideHttpClientTesting(),
    ],
  });
  (TestBed.inject(MenuStore) as unknown as { data: { set(v: unknown): void } }).data.set({
    groups: GROUPS,
    categories: [],
  });
  const fixture = TestBed.createComponent(NavComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    el,
    ui: TestBed.inject(HeaderUiService),
    trigger: el.querySelector<HTMLButtonElement>('.trigger')!,
    menu: el.querySelector<HTMLElement>('#category-menu')!,
  };
}

describe('NavComponent', () => {
  it('renders the groups with their category links in the menu', async () => {
    const { el } = await setup();
    expect(Array.from(el.querySelectorAll('#category-menu h3')).map((h) => h.textContent)).toEqual([
      'Компютри и периферия',
      'Софтуер и услуги',
    ]);
    expect(el.querySelector('#category-menu a[href="/izrabotka-na-saitove"]')).not.toBeNull();
    expect(el.querySelector('#category-menu a[href="/katalog"]')!.textContent).toBe(
      'Всички продукти',
    );
  });

  it('opens on click and closes on a second click', async () => {
    const { fixture, trigger, menu } = await setup();
    expect(menu.hidden).toBe(true);
    trigger.click();
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(menu.hidden).toBe(false);
    trigger.click();
    fixture.detectChanges();
    expect(menu.hidden).toBe(true);
  });

  it('Esc closes the menu and returns focus to the trigger', async () => {
    const { fixture, trigger, menu } = await setup();
    trigger.click();
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(menu.hidden).toBe(true);
    expect(document.activeElement).toBe(trigger);
  });

  it('closes on an outside click but not on a click inside', async () => {
    const { fixture, trigger, menu, el } = await setup();
    trigger.click();
    fixture.detectChanges();
    menu.querySelector('h3')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(menu.hidden).toBe(false);
    el.ownerDocument.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(menu.hidden).toBe(true);
  });

  it('closes on navigation', async () => {
    const { fixture, trigger, menu } = await setup();
    trigger.click();
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/promotsii');
    fixture.detectChanges();
    expect(menu.hidden).toBe(true);
  });

  it('opening the menu closes the popover state', async () => {
    const { ui, trigger } = await setup();
    ui.openPopover('cart', document.createElement('a'));
    expect(ui.popover()).not.toBeNull();
    trigger.click();
    expect(ui.popover()).toBeNull();
    expect(ui.menuOpen()).toBe(true);
  });

  it('Esc leaves the menu to an open popover', async () => {
    const { ui } = await setup();
    ui.menuOpen.set(true);
    ui.popover.set({ kind: 'cart', anchor: document.createElement('a') });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(ui.menuOpen()).toBe(true);
  });

  it('marks the active link with aria-current and styles Промоции as promo', async () => {
    const { fixture, el } = await setup();
    await TestBed.inject(Router).navigateByUrl('/promotsii');
    fixture.detectChanges();
    const links = Array.from(el.querySelectorAll<HTMLAnchorElement>('.links a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/promotsii',
      '/paketi',
      '/katalog/softuer-i-litsenzi',
      '/info/uslugi-i-poddrazhka',
      '/info/kak-rabotim',
    ]);
    expect(links[0].getAttribute('aria-current')).toBe('page');
    expect(links[0].classList.contains('promo-nav')).toBe(true);
    expect(links[1].hasAttribute('aria-current')).toBe(false);
  });

  it('the VAT switch sets the service and aria-pressed', async () => {
    const { fixture, el } = await setup();
    const [ex, inc] = Array.from(el.querySelectorAll<HTMLButtonElement>('astex-vat-switch button'));
    expect(ex.getAttribute('aria-pressed')).toBe('true');
    inc.click();
    fixture.detectChanges();
    expect(TestBed.inject(VatModeService).incVat()).toBe(true);
    expect(inc.getAttribute('aria-pressed')).toBe('true');
    expect(ex.getAttribute('aria-pressed')).toBe('false');
    ex.click();
    expect(TestBed.inject(VatModeService).incVat()).toBe(false);
  });
});
