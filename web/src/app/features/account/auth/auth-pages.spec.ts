import { HttpTestingController } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { HTTP_PROVIDERS, respond } from '../../../data/basket.testing';
import { ForgotPasswordPage, RESET_SENT } from './forgot-password.page';
import { LoginPage } from './login.page';
import { RegisterPage } from './register.page';
import { ResetPasswordPage } from './reset-password.page';

@Component({ template: '' })
class Blank {}

async function open(url: string) {
  TestBed.configureTestingModule({
    providers: [
      ...HTTP_PROVIDERS,
      provideRouter([
        { path: 'vhod', component: LoginPage },
        { path: 'registratsia', component: RegisterPage },
        { path: 'zabravena-parola', component: ForgotPasswordPage },
        { path: 'nova-parola', component: ResetPasswordPage },
        { path: '**', component: Blank },
      ]),
    ],
  });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  harness.detectChanges();
  const el = harness.routeNativeElement as HTMLElement;
  const http = TestBed.inject(HttpTestingController);
  return { harness, el, http };
}

function type(el: HTMLElement, selector: string, value: string): void {
  const input = el.querySelector<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

const settle = async (h: RouterTestingHarness) => {
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
    await new Promise((r) => setTimeout(r));
  }
  h.detectChanges();
};

const fail = (http: HttpTestingController, url: string, status: number, body: object) =>
  respond(http, 'POST', '/api' + url, body, { status, statusText: 'x' });

describe('auth pages', () => {
  it('login: shows the page heading and keeps ?next on the register link', async () => {
    const { el } = await open('/vhod?next=%2Fkolichka');
    expect(el.textContent).toContain('Добре дошли');
    const link = el.querySelector<HTMLAnchorElement>('a[href^="/registratsia"]')!;
    expect(link.getAttribute('href')).toContain('next=%2Fkolichka');
  });

  it('login: does not send an empty form', async () => {
    const { harness, el, http } = await open('/vhod');
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(harness);
    http.expectNone((r) => r.method === 'POST');
  });

  it('register: shows the duplicate-email error under the email field with links', async () => {
    const { harness, el, http } = await open('/registratsia');
    type(el, '[formcontrolname=name]', 'Иван Иванов');
    type(el, '[formcontrolname=email]', 'ivan@example.com');
    type(el, '[formcontrolname=password]', 'test-parola-123');
    type(el, '[formcontrolname=password_confirmation]', 'test-parola-123');
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(harness);
    const msg = 'Вече има профил с този имейл. Влезте или възстановете паролата си.';
    await fail(http, '/auth/register', 422, { message: msg, errors: { email: [msg] } });
    await settle(harness);
    expect(el.textContent).toContain(msg);
    expect(el.querySelector('a[href^="/vhod"]')).toBeTruthy();
    expect(el.querySelector('a[href="/zabravena-parola"]')).toBeTruthy();
  });

  it('register: blocks a mismatching confirmation', async () => {
    const { harness, el, http } = await open('/registratsia');
    type(el, '[formcontrolname=name]', 'Иван');
    type(el, '[formcontrolname=email]', 'ivan@example.com');
    type(el, '[formcontrolname=password]', 'test-parola-123');
    type(el, '[formcontrolname=password_confirmation]', 'other-parola-1');
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(harness);
    expect(el.textContent).toContain('Паролите не съвпадат.');
    http.expectNone((r) => r.method === 'POST');
  });

  it('forgot: shows the notice after submit even on a 429', async () => {
    const { harness, el, http } = await open('/zabravena-parola');
    type(el, '[formcontrolname=email]', 'ivan@example.com');
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(harness);
    await fail(http, '/auth/forgot-password', 429, { message: 'Too Many Attempts.' });
    await settle(harness);
    const status = el.querySelector('p#reset-status[role=status]')!;
    expect(status.textContent).toContain(RESET_SENT);
    expect((el.querySelector('[formcontrolname=email]') as HTMLInputElement).value).toBe('');
  });

  it('reset: shows the invalid-link text when token or email is missing', async () => {
    const { el } = await open('/nova-parola?email=a%40b.bg');
    expect(el.textContent).toContain('Връзката е невалидна или е изтекла. Поискайте нова.');
    expect(el.querySelector('a[href="/zabravena-parola"]')).toBeTruthy();
    expect(el.querySelector('form')).toBeNull();
  });

  it('reset: shows the form with a read-only email when the link is complete', async () => {
    const { el } = await open('/nova-parola?token=t&email=ivan%40example.com');
    const email = el.querySelector<HTMLInputElement>('input[readonly]')!;
    expect(email.value).toBe('ivan@example.com');
  });
});
