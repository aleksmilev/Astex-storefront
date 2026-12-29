import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { REQUEST } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from './api-base';
import { apiBaseInterceptor } from './api-base.interceptor';

function setup(base: string, request: Request | null = null) {
  TestBed.configureTestingModule({
    providers: [
      { provide: API_BASE_URL, useValue: base },
      { provide: REQUEST, useValue: request },
      provideHttpClient(withInterceptors([apiBaseInterceptor])),
      provideHttpClientTesting(),
    ],
  });
  return { http: TestBed.inject(HttpClient), ctrl: TestBed.inject(HttpTestingController) };
}

describe('apiBaseInterceptor', () => {
  it('prefixes /api and /sanctum URLs with the base', () => {
    const { http, ctrl } = setup('http://api:8000');
    http.get('/api/x').subscribe();
    http.get('/sanctum/csrf-cookie').subscribe();
    ctrl.expectOne('http://api:8000/api/x').flush({});
    ctrl.expectOne('http://api:8000/sanctum/csrf-cookie').flush({});
  });

  it('leaves URLs alone without a base', () => {
    const { http, ctrl } = setup('');
    http.get('/api/x').subscribe();
    ctrl.expectOne('/api/x').flush({});
  });

  it('ignores absolute and non-API URLs', () => {
    const { http, ctrl } = setup('http://api:8000');
    http.get('https://example.com/api/x').subscribe();
    http.get('/assets/a.json').subscribe();
    ctrl.expectOne('https://example.com/api/x').flush({});
    ctrl.expectOne('/assets/a.json').flush({});
  });

  it('also rewrites same-origin absolute API URLs (what Angular SSR makes of relative ones)', () => {
    const { http, ctrl } = setup('http://nginx:8080');
    const origin = document.location.origin;
    http.get(`${origin}/api/menu?x=1`).subscribe();
    http.get(`${origin}/assets/a.json`).subscribe();
    ctrl.expectOne('http://nginx:8080/api/menu?x=1').flush({});
    ctrl.expectOne(`${origin}/assets/a.json`).flush({});
  });

  it('forwards the visitor cookie only for content and the editor session', () => {
    const req = new Request('http://localhost/', { headers: { cookie: 'astex_session=abc' } });
    const { http, ctrl } = setup('http://api:8000', req);
    http.get('/api/content?groups=home').subscribe();
    http.get('/api/editor/session').subscribe();
    http.get('/api/products').subscribe();
    http.post('/api/content', {}).subscribe();
    expect(
      ctrl.expectOne('http://api:8000/api/content?groups=home').request.headers.get('Cookie'),
    ).toBe('astex_session=abc');
    expect(ctrl.expectOne('http://api:8000/api/editor/session').request.headers.get('Cookie')).toBe(
      'astex_session=abc',
    );
    expect(ctrl.expectOne('http://api:8000/api/products').request.headers.has('Cookie')).toBe(
      false,
    );
    expect(ctrl.expectOne((r) => r.method === 'POST').request.headers.has('Cookie')).toBe(false);
  });
});
