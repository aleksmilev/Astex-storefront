import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ToastService } from '../../core/toast/toast.service';
import { NewsletterBandComponent } from './newsletter-band.component';

function setup() {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(NewsletterBandComponent);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const http = TestBed.inject(HttpTestingController);
  const toast = TestBed.inject(ToastService);
  const email = el.querySelector<HTMLInputElement>('#newsletter-email')!;
  const form = el.querySelector('form')!;
  const submit = () => form.dispatchEvent(new Event('submit', { cancelable: true }));
  return { fixture, el, http, toast, email, form, submit };
}

/** ApiService fetches the CSRF cookie before the first write: answer it, then answer the newsletter request. */
async function flushPost(http: HttpTestingController, response: object, status = 200) {
  const req = await vi.waitFor(() => {
    http.match('/sanctum/csrf-cookie').forEach((r) => r.flush(''));
    const found = http.match('/api/newsletter');
    expect(found.length).toBe(1);
    return found[0];
  });
  req.flush(response, { status, statusText: String(status) });
  return req;
}

describe('NewsletterBandComponent', () => {
  it('has the heading, the privacy link, a labelled email field and a hidden honeypot', () => {
    const { el } = setup();
    expect(el.querySelector('h2')?.textContent).toBe('Оферти и нови цени по имейл');
    expect(el.querySelector('p a')?.getAttribute('href')).toBe('/info/poveritelnost');
    expect(el.querySelector('label[for="newsletter-email"]')?.textContent).toBe(
      'Имейл за бюлетина',
    );
    expect(el.querySelector('#newsletter-email')?.getAttribute('placeholder')).toBe('Вашият имейл');
    const hp = el.querySelector<HTMLInputElement>('input[name="website"]')!;
    expect(hp.tabIndex).toBe(-1);
    expect(hp.getAttribute('autocomplete')).toBe('off');
    expect(el.querySelector('button')?.textContent).toBe('Абонирай се');
    // purple background: the lime focus outline of the dark areas applies
    expect(el.querySelector('.band')?.classList.contains('on-dark')).toBe(true);
  });

  it('an invalid email calls reportValidity and sends nothing', () => {
    const { form, email, http, submit } = setup();
    const report = vi.spyOn(form, 'reportValidity');
    email.value = 'nope';
    submit();
    expect(report).toHaveBeenCalled();
    http.expectNone('/api/newsletter');
  });

  it('success posts the email and honeypot, clears the field and shows the toast', async () => {
    const { email, http, toast, submit } = setup();
    email.value = ' ivan@example.bg ';
    submit();
    const req = await flushPost(http, {
      message: 'Изпратихме ви имейл за потвърждение на абонамента.',
    });
    expect(req.request.body).toEqual({ email: 'ivan@example.bg', website: '' });
    expect(email.value).toBe('');
    expect(toast.message()).toBe('Изпратихме ви имейл за потвърждение на абонамента.');
  });

  it('a 429 shows the server message; other errors show the generic one', async () => {
    const first = setup();
    first.email.value = 'ivan@example.bg';
    first.submit();
    await flushPost(first.http, { message: 'Твърде много опити. Опитайте отново по-късно.' }, 429);
    expect(first.toast.message()).toBe('Твърде много опити. Опитайте отново по-късно.');
    expect(first.email.value).toBe('ivan@example.bg');
  });

  it('a server failure shows the generic error', async () => {
    const { email, http, toast, submit } = setup();
    email.value = 'ivan@example.bg';
    submit();
    await flushPost(http, {}, 500);
    expect(toast.message()).toBe('Възникна грешка. Опитайте отново.');
  });
});
