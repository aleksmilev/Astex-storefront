import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiError } from '../../core/api/api.service';
import { CheckoutApi } from '../../core/api/checkout-api.service';
import { SessionStore } from '../../data/session.store';
import { LAST_ORDER_KEY } from './checkout-storage';
import { ConfirmationPage, NEUTRAL_TEXT } from './confirmation-page.component';

const ORDER = { number: 'AX-1234567', email: 'ivan@example.bg', confirmation_token: 'tok' };

function setup(opts: { signedIn?: boolean; confirmation?: ReturnType<typeof vi.fn> } = {}) {
  const confirmation = opts.confirmation ?? vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: CheckoutApi, useValue: { confirmation } },
      { provide: SessionStore, useValue: { signedIn: signal(opts.signedIn ?? false) } },
    ],
  });
  const f = TestBed.createComponent(ConfirmationPage);
  f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement, confirmation };
}

describe('ConfirmationPage', () => {
  beforeEach(() => {
    sessionStorage.clear();
    history.replaceState(null, '');
  });

  it('shows the order from the router state', async () => {
    history.replaceState({ order: ORDER }, '');
    const { f, el } = setup();
    await f.whenStable();
    f.detectChanges();

    expect(el.querySelector('h2')!.textContent).toBe('Благодарим за поръчката!');
    expect(el.textContent).toContain('Номер: AX-1234567');
    expect(el.textContent).toContain('Изпратихме потвърждение на ivan@example.bg.');
    expect(el.textContent).not.toContain('Към моите поръчки');
    expect(el.textContent).not.toMatch(/демо/i);
  });

  it('links to the customer order when signed in', async () => {
    history.replaceState({ order: ORDER }, '');
    const { f, el } = setup({ signedIn: true });
    await f.whenStable();
    f.detectChanges();

    const link = [...el.querySelectorAll('a')].find((a) => a.textContent === 'Към моите поръчки');
    expect(link!.getAttribute('href')).toBe('/profil/porachki/AX-1234567');
  });

  it('reloads the order by token after a refresh', async () => {
    sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify({ number: 'AX-1234567', token: 'tok' }));
    const { f, el, confirmation } = setup({ confirmation: vi.fn().mockResolvedValue(ORDER) });
    await f.whenStable();
    f.detectChanges();

    expect(confirmation).toHaveBeenCalledWith('tok');
    expect(el.textContent).toContain('AX-1234567');
  });

  it('shows only the neutral message without state, or with an expired token', async () => {
    const none = setup();
    await none.f.whenStable();
    none.f.detectChanges();
    expect(none.el.textContent).toContain(NEUTRAL_TEXT);
    expect(none.el.textContent).not.toContain('AX-');
    TestBed.resetTestingModule();

    sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify({ number: 'AX-1', token: 'old' }));
    const expired = setup({ confirmation: vi.fn().mockRejectedValue(new ApiError(404, 'x')) });
    await expired.f.whenStable();
    expired.f.detectChanges();
    expect(expired.el.textContent).toContain(NEUTRAL_TEXT);
    expect(sessionStorage.getItem(LAST_ORDER_KEY)).toBeNull();
  });
});
