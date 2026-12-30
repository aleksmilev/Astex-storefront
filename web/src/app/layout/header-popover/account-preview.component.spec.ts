import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ToastService } from '../../core/toast/toast.service';
import { BasketStore } from '../../data/basket.store';
import { respond } from '../../data/basket.testing';
import { Me } from '../../data/session.model';
import { SessionStore } from '../../data/session.store';
import { AccountPreviewComponent } from './account-preview.component';

const ME: Me = {
  id: 12,
  name: 'Иван Петров',
  first_name: 'Иван',
  initials: 'ИП',
  email: 'ivan@example.bg',
  email_verified: true,
  phone: null,
  city: null,
  address: null,
  company: null,
  eik: null,
};

describe('AccountPreviewComponent', () => {
  const reload = vi.fn(() => Promise.resolve());

  beforeEach(() => {
    reload.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BasketStore, useValue: { reload } },
      ],
    });
  });

  const text = (el: HTMLElement) => el.textContent!.replace(/\s+/g, ' ');

  async function signIn(): Promise<void> {
    const ctrl = TestBed.inject(HttpTestingController);
    const session = TestBed.inject(SessionStore);
    const login = session.login('ivan@example.bg', 'x');
    await respond(ctrl, 'POST', '/api/auth/login', { data: ME });
    await login;
  }

  it('shows the quick login for a guest, without the demo note', () => {
    const fixture = TestBed.createComponent(AccountPreviewComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(text(el)).toContain('Вашето ИТ оборудване на едно място.');
    expect(text(el)).toContain('Забравена парола?');
    expect(text(el)).toContain('Нямате профил?');
    expect(text(el)).not.toContain('Демонстрац');
    expect(el.querySelector('input[type=email]')).not.toBeNull();
    expect(el.querySelector('[data-logout]')).toBeNull();
  });

  it('shows the profile block, three links and the logout button when signed in', async () => {
    await signIn();
    const fixture = TestBed.createComponent(AccountPreviewComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.avatar')!.textContent).toBe('ИП');
    expect(text(el)).toContain('Иван Петров');
    expect(text(el)).toContain('ivan@example.bg');
    expect(Array.from(el.querySelectorAll('.links a')).map((a) => a.getAttribute('href'))).toEqual([
      '/profil',
      '/lyubimi',
      '/kolichka',
    ]);
    expect(el.querySelector('[data-logout]')!.textContent!.trim()).toBe('Изход');
    expect(el.querySelector('input[type=password]')).toBeNull();
  });

  it('signs in from the form, shows the toast and closes the popover', async () => {
    const ctrl = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AccountPreviewComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const email = el.querySelector<HTMLInputElement>('input[type=email]')!;
    const password = el.querySelector<HTMLInputElement>('input[type=password]')!;
    email.value = ' ivan@example.bg ';
    email.dispatchEvent(new Event('input'));
    password.value = 'secret-pass';
    password.dispatchEvent(new Event('input'));

    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    const sent = await respond(ctrl, 'POST', '/api/auth/login', { data: ME });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(sent.body).toEqual({ email: 'ivan@example.bg', password: 'secret-pass' });
    expect(TestBed.inject(SessionStore).signedIn()).toBe(true);
    expect(TestBed.inject(ToastService).message()).toBe('Влязохте в профила си.');
    expect(text(el)).toContain('Иван Петров');
  });

  it('shows the server error inline with role=alert and stays a guest', async () => {
    const ctrl = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AccountPreviewComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLInputElement>('input[type=email]')!.value = 'ivan@example.bg';
    el.querySelector<HTMLInputElement>('input[type=email]')!.dispatchEvent(new Event('input'));
    el.querySelector<HTMLInputElement>('input[type=password]')!.value = 'bad';
    el.querySelector<HTMLInputElement>('input[type=password]')!.dispatchEvent(new Event('input'));

    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await respond(
      ctrl,
      'POST',
      '/api/auth/login',
      {
        message: 'Невалиден имейл или парола.',
        errors: { email: ['Невалиден имейл или парола.'] },
      },
      { status: 422, statusText: 'Unprocessable' },
    );
    await fixture.whenStable();
    fixture.detectChanges();

    const alert = el.querySelector('p[role=alert]')!;
    expect(alert.textContent).toBe('Невалиден имейл или парола.');
    expect(TestBed.inject(SessionStore).signedIn()).toBe(false);
    expect(el.querySelector('button[type=submit]')!.textContent!.trim()).toBe('Вход');
  });

  it('does not send an empty form', () => {
    const ctrl = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AccountPreviewComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    ctrl.expectNone('/api/auth/login');
    expect(el.querySelector('p[role=alert]')).not.toBeNull();
  });

  it('logout signs out, goes home and shows the toast', async () => {
    await signIn();
    const ctrl = TestBed.inject(HttpTestingController);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AccountPreviewComponent);
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-logout]').click();
    await respond(ctrl, 'POST', '/api/auth/logout', {}, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();

    expect(TestBed.inject(SessionStore).signedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith('/');
    expect(TestBed.inject(ToastService).message()).toBe('Излязохте от профила си.');
    expect(reload).toHaveBeenCalledTimes(2); // login + logout
  });
});
