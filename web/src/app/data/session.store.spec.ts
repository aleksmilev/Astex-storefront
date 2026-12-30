import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiError } from '../core/api/api.service';
import { BasketStore } from './basket.store';
import { eventually, respond } from './basket.testing';
import { Me } from './session.model';
import { SessionStore } from './session.store';

const ME: Me = {
  id: 12,
  name: 'Иван Петров',
  first_name: 'Иван',
  initials: 'ИП',
  email: 'ivan@example.bg',
  email_verified: false,
  phone: null,
  city: null,
  address: null,
  company: null,
  eik: null,
};

describe('SessionStore', () => {
  let ctrl: HttpTestingController;
  let session: SessionStore;
  const reload = vi.fn(() => Promise.resolve());

  beforeEach(() => {
    reload.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BasketStore, useValue: { reload } },
      ],
    });
    ctrl = TestBed.inject(HttpTestingController);
    session = TestBed.inject(SessionStore);
  });

  afterEach(() => ctrl.verify());

  it('starts as a guest and not ready', () => {
    expect(session.customer()).toBeNull();
    expect(session.signedIn()).toBe(false);
    expect(session.ready()).toBe(false);
  });

  it('init() reads /api/me and becomes ready', async () => {
    const done = session.init();
    await eventually(() => ctrl.expectOne('/api/me')).then((r) => r.flush({ data: ME }));
    await done;

    expect(session.customer()).toEqual(ME);
    expect(session.signedIn()).toBe(true);
    expect(session.ready()).toBe(true);
    expect(session.authChanged()).toBe(1);
  });

  it('init() for a guest ends ready and signed out', async () => {
    const done = session.init();
    await eventually(() => ctrl.expectOne('/api/me')).then((r) => r.flush({ data: null }));
    await done;

    expect(session.signedIn()).toBe(false);
    expect(session.ready()).toBe(true);
    expect(session.authChanged()).toBe(0);
  });

  it('init() treats a failed /api/me as a guest but still becomes ready', async () => {
    const done = session.init();
    await eventually(() => ctrl.expectOne('/api/me')).then((r) =>
      r.flush({}, { status: 500, statusText: 'Server Error' }),
    );
    await done;

    expect(session.signedIn()).toBe(false);
    expect(session.ready()).toBe(true);
  });

  it('login() signs in and reloads the baskets', async () => {
    const login = session.login('ivan@example.bg', 'secret-pass');
    const sent = await respond(ctrl, 'POST', '/api/auth/login', { data: ME });
    await login;

    expect(sent.body).toEqual({ email: 'ivan@example.bg', password: 'secret-pass' });
    expect(session.customer()?.first_name).toBe('Иван');
    expect(reload).toHaveBeenCalledTimes(1);
    expect(session.authChanged()).toBe(1);
  });

  it('a failed login leaves the customer null and does not touch the baskets', async () => {
    const login = session.login('ivan@example.bg', 'bad');
    const caught = login.catch((e: unknown) => e);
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
    const err = (await caught) as ApiError;

    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(422);
    expect(err.errors?.['email'][0]).toBe('Невалиден имейл или парола.');
    expect(session.customer()).toBeNull();
    expect(reload).not.toHaveBeenCalled();
  });

  it('register() signs in and reloads the baskets', async () => {
    const dto = {
      name: 'Иван Петров',
      email: 'ivan@example.bg',
      password: 'tajna-parola-1',
      password_confirmation: 'tajna-parola-1',
    };
    const reg = session.register(dto);
    const sent = await respond(ctrl, 'POST', '/api/auth/register', { data: ME });
    await reg;

    expect(sent.body).toEqual(dto);
    expect(session.signedIn()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('logout() clears the customer and reloads the baskets', async () => {
    const init = session.init();
    await eventually(() => ctrl.expectOne('/api/me')).then((r) => r.flush({ data: ME }));
    await init;

    const out = session.logout();
    await respond(ctrl, 'POST', '/api/auth/logout', {}, { status: 204, statusText: 'No Content' });
    await out;

    expect(session.customer()).toBeNull();
    expect(session.signedIn()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(session.authChanged()).toBe(2);
  });

  it('logout() still signs out locally when the request fails', async () => {
    const init = session.init();
    await eventually(() => ctrl.expectOne('/api/me')).then((r) => r.flush({ data: ME }));
    await init;

    const out = session.logout();
    await respond(
      ctrl,
      'POST',
      '/api/auth/logout',
      {},
      { status: 401, statusText: 'Unauthorized' },
    );
    await out;

    expect(session.signedIn()).toBe(false);
  });

  it('updateProfile() stores the returned customer and reports an email change', async () => {
    const dto = {
      name: 'Иван П.',
      email: 'new@example.bg',
      phone: null,
      city: null,
      address: null,
      company: null,
      eik: null,
    };
    const upd = session.updateProfile(dto);
    await respond(ctrl, 'PUT', '/api/me', {
      data: { ...ME, name: 'Иван П.', email: 'new@example.bg' },
      meta: { email_changed: true },
    });
    const result = await upd;

    expect(result.emailChanged).toBe(true);
    expect(session.customer()?.email).toBe('new@example.bg');
  });

  it('a 401 on a personal write ends the local session', async () => {
    const init = session.init();
    await eventually(() => ctrl.expectOne('/api/me')).then((r) => r.flush({ data: ME }));
    await init;

    const change = session
      .changePassword({ current_password: 'a', password: 'b', password_confirmation: 'b' })
      .catch((e: unknown) => e);
    await respond(
      ctrl,
      'PUT',
      '/api/me/password',
      { message: 'Необходим е вход.' },
      { status: 401, statusText: 'Unauthorized' },
    );
    const err = (await change) as ApiError;

    expect(err.status).toBe(401);
    expect(session.signedIn()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('forgotPassword() returns the server message', async () => {
    const forgot = session.forgotPassword('ivan@example.bg');
    await respond(ctrl, 'POST', '/api/auth/forgot-password', { message: 'Изпратено.' });

    expect(await forgot).toBe('Изпратено.');
  });
});
