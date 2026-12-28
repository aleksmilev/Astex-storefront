import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiError, ApiService } from './api.service';

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return { api: TestBed.inject(ApiService), ctrl: TestBed.inject(HttpTestingController) };
}

describe('ApiService', () => {
  it('maps 422 to ApiError with field errors', () => {
    const { api, ctrl } = setup();
    let error: ApiError | undefined;
    api.get('/api/products').subscribe({ error: (e) => (error = e) });
    ctrl
      .expectOne('/api/products')
      .flush(
        { message: 'Попълнете „Имейл“.', errors: { email: ['Попълнете „Имейл“.'] } },
        { status: 422, statusText: 'Unprocessable' },
      );
    expect(error).toBeInstanceOf(ApiError);
    expect(error?.status).toBe(422);
    expect(error?.errors).toEqual({ email: ['Попълнете „Имейл“.'] });
  });

  it('serialises query params', () => {
    const { api, ctrl } = setup();
    api.get('/api/products', { q: 'hp', brand: ['dell', 'hp'] }).subscribe();
    const req = ctrl.expectOne((r) => r.url === '/api/products');
    expect(req.request.params.getAll('brand')).toEqual(['dell', 'hp']);
    req.flush({});
  });

  it('fetches the CSRF cookie once before mutating calls', () => {
    const { api, ctrl } = setup();
    api.post('/api/a', {}).subscribe();
    ctrl.expectOne('/sanctum/csrf-cookie').flush('');
    ctrl.expectOne('/api/a').flush({});
    api.post('/api/b', {}).subscribe();
    ctrl.expectNone('/sanctum/csrf-cookie');
    ctrl.expectOne('/api/b').flush({});
  });

  it('retries once after a 419 with a fresh CSRF cookie', () => {
    const { api, ctrl } = setup();
    let result: unknown;
    api.post('/api/a', { x: 1 }).subscribe((r) => (result = r));
    ctrl.expectOne('/sanctum/csrf-cookie').flush('');
    ctrl.expectOne('/api/a').flush({ message: 'x' }, { status: 419, statusText: 'Expired' });
    ctrl.expectOne('/sanctum/csrf-cookie').flush('');
    ctrl.expectOne('/api/a').flush({ ok: true });
    expect(result).toEqual({ ok: true });
  });

  it('gives up after a second 419', () => {
    const { api, ctrl } = setup();
    let error: ApiError | undefined;
    api.post('/api/a', {}).subscribe({ error: (e) => (error = e) });
    ctrl.expectOne('/sanctum/csrf-cookie').flush('');
    ctrl
      .expectOne('/api/a')
      .flush({ message: 'Сесията е изтекла.' }, { status: 419, statusText: 'Expired' });
    ctrl.expectOne('/sanctum/csrf-cookie').flush('');
    ctrl
      .expectOne('/api/a')
      .flush({ message: 'Сесията е изтекла.' }, { status: 419, statusText: 'Expired' });
    expect(error?.status).toBe(419);
  });

  it('reports a network failure in Bulgarian', () => {
    const { api, ctrl } = setup();
    let error: ApiError | undefined;
    api.get('/api/x').subscribe({ error: (e) => (error = e) });
    ctrl.expectOne('/api/x').error(new ProgressEvent('error'));
    expect(error?.status).toBe(0);
    expect(error?.message).toBe('Няма връзка със сървъра. Опитайте отново.');
  });
});
