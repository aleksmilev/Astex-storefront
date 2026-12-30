import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ApiError } from '../../../core/api/api.service';
import { ToastService } from '../../../core/toast/toast.service';
import { BasketStore } from '../../../data/basket.store';
import { MyOrdersApi } from '../../../data/my-orders.service';
import { FavoritesStore } from '../../../data/favorites.store';
import { Me } from '../../../data/session.model';
import { SessionStore } from '../../../data/session.store';
import { ProfileDetailsComponent } from './profile-details.component';
import { ProfileLayoutComponent } from './profile-layout.component';
import { ProfileOrdersComponent } from './profile-orders.component';
import { ProfileOverviewComponent } from './profile-overview.component';

const ME: Me = {
  id: 1,
  name: 'Иван Петров',
  first_name: 'Иван',
  initials: 'ИП',
  email: 'ivan@example.bg',
  email_verified: true,
  phone: '+359 88 123 4567',
  city: 'София',
  address: 'ул. Примерна 12',
  company: null,
  eik: null,
};

async function open(url: string, me: Partial<Me> = {}) {
  const session = {
    customer: signal<Me>({ ...ME, ...me }),
    refresh: vi.fn().mockResolvedValue(undefined),
    resendVerification: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
    updateProfile: vi.fn(),
    changePassword: vi.fn().mockResolvedValue(undefined),
  };
  const show = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      { provide: SessionStore, useValue: session },
      { provide: ToastService, useValue: { show } },
      {
        provide: MyOrdersApi,
        useValue: {
          list: vi.fn().mockResolvedValue({
            data: [],
            meta: { total: 7, page: 1, per_page: 1, last_page: 7 },
          }),
        },
      },
      { provide: BasketStore, useValue: { cartCount: signal(5) } },
      { provide: FavoritesStore, useValue: { favoritesCount: signal(3) } },
      provideRouter([
        {
          path: 'profil',
          component: ProfileLayoutComponent,
          children: [
            { path: '', component: ProfileOverviewComponent },
            { path: 'danni', component: ProfileDetailsComponent },
            { path: 'porachki', component: ProfileOrdersComponent },
          ],
        },
        { path: '**', children: [] },
      ]),
    ],
  });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  harness.detectChanges();
  const el = harness.routeNativeElement as HTMLElement;
  return { harness, el, session, show };
}

function type(el: HTMLElement, selector: string, value: string): void {
  const input = el.querySelector<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

const settle = async (h: RouterTestingHarness) => {
  for (let i = 0; i < 5; i++) {
    await new Promise((r) => setTimeout(r));
  }
  h.detectChanges();
};

describe('profile overview', () => {
  it('shows the real name, initials, greeting and the counts', async () => {
    const { el } = await open('/profil');
    expect(el.querySelector('.avatar')!.textContent).toBe('ИП');
    expect(el.textContent).toContain('Здравейте, Иван!');
    const counts = [...el.querySelectorAll('.stats strong')].map((e) => e.textContent);
    expect(counts).toEqual(['7', '3', '5']);
    expect(el.textContent).toContain('София, ул. Примерна 12');
  });

  it('shows «—» for a missing address and the company rows only when present', async () => {
    const { el } = await open('/profil', {
      city: null,
      address: null,
      company: 'Фирма ООД',
      eik: '123456789',
    });
    const dd = [...el.querySelectorAll('.details dd')].map((e) => e.textContent);
    expect(dd).toContain('—');
    expect(dd).toContain('Фирма ООД');
    expect(dd).toContain('123456789');
  });

  it('marks the active tab with aria-current', async () => {
    const { el } = await open('/profil/danni');
    const current = el.querySelector('nav a[aria-current=page]')!;
    expect(current.textContent).toContain('Лични данни');
  });
});

describe('profile layout banner and ?verified', () => {
  it('shows the banner for an unverified email and resends the link', async () => {
    const { harness, el, session, show } = await open('/profil', { email_verified: false });
    expect(el.querySelector('#verify-banner')!.textContent).toContain(
      'Изпратихме връзка на ivan@example.bg',
    );
    el.querySelector<HTMLButtonElement>('#verify-banner button')!.click();
    await settle(harness);
    expect(session.resendVerification).toHaveBeenCalled();
    expect(show).toHaveBeenCalledWith('Изпратихме нова връзка за потвърждение.');
  });

  it('has no banner when verified', async () => {
    const { el } = await open('/profil');
    expect(el.querySelector('#verify-banner')).toBeNull();
  });

  it.each([
    ['1', 'Имейлът е потвърден.'],
    ['0', 'Връзката за потвърждение е невалидна или е изтекла.'],
  ])('?verified=%s shows the toast and removes the parameter', async (flag, text) => {
    const { harness, show } = await open(`/profil?verified=${flag}`);
    await settle(harness);
    expect(show).toHaveBeenCalledWith(text);
    expect(location.search).not.toContain('verified');
  });
});

describe('profile details', () => {
  it('rejects a bad ЕИК and a bad phone without sending', async () => {
    const { harness, el, session } = await open('/profil/danni');
    type(el, '#profile-form [formcontrolname=eik]', '12345');
    type(el, '#profile-form [formcontrolname=phone]', 'abc');
    el.querySelector('#profile-form')!.dispatchEvent(new Event('submit'));
    await settle(harness);
    expect(el.textContent).toContain('ЕИК трябва да съдържа 9 или 13 цифри.');
    expect(el.textContent).toContain('Въведете валиден телефон.');
    expect(session.updateProfile).not.toHaveBeenCalled();
  });

  it('sends empty optional fields as null, strips spaces from the ЕИК and shows the status', async () => {
    const { harness, el, session, show } = await open('/profil/danni');
    session.updateProfile.mockResolvedValue({
      me: { ...ME, eik: '123456789' },
      emailChanged: false,
    });
    type(el, '#profile-form [formcontrolname=city]', '');
    type(el, '#profile-form [formcontrolname=eik]', '123 456 789');
    el.querySelector('#profile-form')!.dispatchEvent(new Event('submit'));
    await settle(harness);
    expect(session.updateProfile).toHaveBeenCalledWith(
      expect.objectContaining({ city: null, eik: '123456789', company: null }),
    );
    expect(el.querySelector('#profile-status')!.textContent).toBe('Промените са запазени.');
    expect(show).toHaveBeenCalledWith('Промените са запазени.');
  });

  it('asks to confirm the new email when the email changed', async () => {
    const { harness, el, session, show } = await open('/profil/danni');
    session.updateProfile.mockResolvedValue({
      me: { ...ME, email: 'new@example.bg' },
      emailChanged: true,
    });
    type(el, '#profile-form [formcontrolname=email]', 'new@example.bg');
    el.querySelector('#profile-form')!.dispatchEvent(new Event('submit'));
    await settle(harness);
    expect(show).toHaveBeenCalledWith('Промените са запазени. Потвърдете новия имейл.');
  });

  it('maps the server «Текущата парола е грешна.» to the current-password field', async () => {
    const { harness, el, session } = await open('/profil/danni');
    const msg = 'Текущата парола е грешна.';
    session.changePassword.mockRejectedValue(new ApiError(422, msg, { current_password: [msg] }));
    type(el, '#password-form [formcontrolname=current_password]', 'wrong-password');
    type(el, '#password-form [formcontrolname=password]', 'nova-parola-456');
    type(el, '#password-form [formcontrolname=password_confirmation]', 'nova-parola-456');
    el.querySelector('#password-form')!.dispatchEvent(new Event('submit'));
    await settle(harness);
    expect(el.querySelector('#password-form')!.textContent).toContain(msg);
  });

  it('blocks a mismatching confirmation and a password equal to the email', async () => {
    const { harness, el, session } = await open('/profil/danni');
    type(el, '#password-form [formcontrolname=current_password]', 'x-parola-123');
    type(el, '#password-form [formcontrolname=password]', 'ivan@example.bg');
    type(el, '#password-form [formcontrolname=password_confirmation]', 'other-parola-1');
    el.querySelector('#password-form')!.dispatchEvent(new Event('submit'));
    await settle(harness);
    const text = el.querySelector('#password-form')!.textContent!;
    expect(text).toContain('Паролата не може да съвпада с имейла.');
    expect(text).toContain('Паролите не съвпадат.');
    expect(session.changePassword).not.toHaveBeenCalled();
  });
});
