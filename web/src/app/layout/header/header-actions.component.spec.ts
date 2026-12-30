import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HeaderActionsComponent } from './header-actions.component';
import { BasketStore } from '../../data/basket.store';
import { FavoritesStore } from '../../data/favorites.store';
import { SessionStore } from '../../data/session.store';
import { SHOP_CONFIG, eventually } from '../../data/basket.testing';

describe('HeaderActionsComponent', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }),
  );

  it('hides the badges at 0 and labels the links "Любими (0)" / "Количка (0)"', () => {
    const fixture = TestBed.createComponent(HeaderActionsComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const links = Array.from(el.querySelectorAll('a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/lyubimi', '/vhod', '/kolichka']);
    expect(links.map((a) => a.querySelector('.title')!.textContent)).toEqual([
      'Любими',
      'Вход',
      'Количка',
    ]);
    expect(links[0].getAttribute('aria-label')).toBe('Любими (0)');
    expect(links[2].getAttribute('aria-label')).toBe('Количка (0)');
    el.querySelectorAll<HTMLElement>('.count').forEach((c) => expect(c.hidden).toBe(true));
  });

  it('shows the counts from the stores', async () => {
    const fixture = TestBed.createComponent(HeaderActionsComponent);
    TestBed.inject(BasketStore);
    TestBed.inject(FavoritesStore);
    const ctrl = TestBed.inject(HttpTestingController);
    const loading = TestBed.inject(BasketStore).load();
    const empty = {
      kind: 'cart',
      items: [],
      totals: { count: 3, subtotal: { ex_vat: 0 }, vat: { ex_vat: 0 }, total: { inc_vat: 0 } },
    };
    ctrl.expectOne('/api/shop-config').flush(SHOP_CONFIG);
    await eventually(() => ctrl.expectOne('/api/baskets')).then((r) =>
      r.flush({
        cart: empty,
        quote: { ...empty, kind: 'quote', totals: { ...empty.totals, count: 0 } },
        favorites: { items: [{ id: 7 }], count: 1 },
      }),
    );
    await loading;
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const links = Array.from(el.querySelectorAll('a'));
    expect(links[0].getAttribute('aria-label')).toBe('Любими (1)');
    expect(links[2].getAttribute('aria-label')).toBe('Количка (3)');
    expect(el.querySelectorAll<HTMLElement>('.count')[1].hidden).toBe(false);
    expect(el.querySelectorAll('.count')[1].getAttribute('data-count')).toBe('3');
  });

  describe('account action', () => {
    const me = {
      id: 1,
      name: 'Александра Константинова',
      first_name: 'Александра',
      initials: 'АК',
      email: 'a@example.bg',
      email_verified: true,
      phone: null,
      city: null,
      address: null,
      company: null,
      eik: null,
    };

    function accountLink(fixture: { nativeElement: HTMLElement }): HTMLAnchorElement {
      return fixture.nativeElement.querySelector('a[data-preview=account]')!;
    }

    it('shows «Вход» for a guest and the first name for a customer', () => {
      const fixture = TestBed.createComponent(HeaderActionsComponent);
      fixture.detectChanges();
      expect(accountLink(fixture).querySelector('.title')!.textContent).toBe('Вход');
      expect(accountLink(fixture).getAttribute('aria-label')).toBe('Вход');
      expect(accountLink(fixture).getAttribute('href')).toBe('/vhod');

      const session = TestBed.inject(SessionStore) as unknown as { me: { set(v: unknown): void } };
      session.me.set(me);
      fixture.detectChanges();

      expect(accountLink(fixture).querySelector('.title')!.textContent).toBe('Александра');
      expect(accountLink(fixture).getAttribute('aria-label')).toBe('Профил: Александра');
      expect(accountLink(fixture).getAttribute('href')).toBe('/profil');
    });

    it('cuts a long first name to 12 characters with «…» and falls back to «Моят профил»', () => {
      const fixture = TestBed.createComponent(HeaderActionsComponent);
      const session = TestBed.inject(SessionStore) as unknown as { me: { set(v: unknown): void } };

      session.me.set({ ...me, first_name: 'Константинопол' });
      fixture.detectChanges();
      expect(accountLink(fixture).querySelector('.title')!.textContent).toBe('Константиноп…');

      session.me.set({ ...me, first_name: '' });
      fixture.detectChanges();
      expect(accountLink(fixture).querySelector('.title')!.textContent).toBe('Моят профил');
    });
  });
});
