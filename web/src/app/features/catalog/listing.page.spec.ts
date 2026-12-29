import { Location as Location_ } from '@angular/common';
import { RESPONSE_INIT } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { AstexTitleStrategy } from '../../core/title/astex-title-strategy';

const HEAD = {
  id: 7,
  kind: 'listing',
  name: 'Лаптопи',
  slug: 'laptopi',
  description: 'Бизнес лаптопи.\nС фактура.',
  meta_title: null,
  meta_description: null,
  attributes: [{ key: 'ram_gb', label: 'Памет (RAM)' }],
  product_count: 9,
};
const LISTING = (total = 9) => ({
  data: [],
  facets: [],
  meta: { total, pool_total: 9, page: 1, per_page: 24, last_page: 1, query: null },
});

function setup(init: { status?: number } | null = null) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      { provide: TitleStrategy, useExisting: AstexTitleStrategy },
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: RESPONSE_INIT, useValue: init },
    ],
  });
  return { ctrl: TestBed.inject(HttpTestingController), init };
}

const flushCategory = async (ctrl: HttpTestingController, body: object, status = 200) => {
  const req = await vi.waitFor(() => ctrl.expectOne('/api/categories/laptopi'));
  req.flush(body, { status, statusText: 'x' });
};

describe('ListingPage', () => {
  it('shows the category header, intro and count, and sets title and description', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    const nav = harness.navigateByUrl('/katalog/laptopi');
    await flushCategory(ctrl, HEAD);
    await nav;
    harness.detectChanges();
    const list = ctrl.expectOne((r) => r.url === '/api/products');
    expect(list.request.params.get('category')).toBe('laptopi');
    list.flush(LISTING());
    harness.detectChanges();

    const el = harness.routeNativeElement!;
    expect(el.querySelector('h1')!.textContent).toBe('Лаптопи');
    expect(el.querySelector('h1')!.getAttribute('data-cms-category')).toBe('7');
    expect(el.querySelector('.subtitle')!.textContent).toContain(
      'Изберете според марка, цена и наличност.',
    );
    expect(el.querySelector('.intro')!.textContent).toContain('Бизнес лаптопи.');
    expect(el.querySelector('nav')!.textContent).toContain('Каталог');
    expect(el.querySelector('[role=status]')!.textContent).toContain('9 от 9 продукта');
    expect(TestBed.inject(Title).getTitle()).toBe('Astex – Лаптопи');
    expect(TestBed.inject(Meta).getTag('name="description"')!.content).toBe(
      'Бизнес лаптопи.\nС фактура.',
    );
  });

  it('shows no intro without a description and no subtitle for promotions', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/promotsii');
    harness.detectChanges();
    ctrl.expectOne((r) => r.url === '/api/products').flush(LISTING(5));
    harness.detectChanges();
    const el = harness.routeNativeElement!;
    expect(el.querySelector('h1')!.textContent).toBe('Промоции');
    expect(el.querySelector('.subtitle')).toBeNull();
    expect(el.querySelector('.intro')).toBeNull();
    expect(el.querySelector('h1')!.hasAttribute('data-cms-category')).toBe(false);
  });

  it('search shows the query as the subtitle', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/tarsene?q=dell');
    harness.detectChanges();
    expect(ctrl.expectOne((r) => r.url === '/api/products').request.params.get('q')).toBe('dell');
    expect(harness.routeNativeElement!.querySelector('.subtitle')!.textContent).toContain(
      'За „dell“',
    );
  });

  it('renders the 404 page and status for an unknown category', async () => {
    const { ctrl, init } = setup({});
    const harness = await RouterTestingHarness.create();
    const nav = harness.navigateByUrl('/katalog/laptopi');
    await flushCategory(ctrl, { message: 'x' }, 404);
    await nav;
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('h1')!.textContent).toBe(
      'Страницата не е намерена',
    );
    expect(init!.status).toBe(404);
    ctrl.expectNone((r) => r.url === '/api/products');
  });

  it('redirects an old slug with 301 and keeps the query string', async () => {
    const { ctrl, init } = setup({});
    const harness = await RouterTestingHarness.create();
    const nav = harness.navigateByUrl('/katalog/laptopi?marka=dell');
    await flushCategory(ctrl, { message: 'x', redirect: { slug: 'novi-laptopi' } }, 404);
    const target = await vi.waitFor(() => ctrl.expectOne('/api/categories/novi-laptopi'));
    target.flush({ ...HEAD, slug: 'novi-laptopi' });
    await nav;
    expect(TestBed.inject(Location_).path()).toBe('/katalog/novi-laptopi?marka=dell');
    expect(init!.status).toBe(301);
  });

  it('redirects a page category with 301', async () => {
    const { ctrl, init } = setup({});
    const harness = await RouterTestingHarness.create();
    const nav = harness.navigateByUrl('/katalog/laptopi');
    await flushCategory(ctrl, { kind: 'page', path: '/izrabotka-na-saitove' });
    await nav;
    expect(TestBed.inject(Location_).path()).toBe('/izrabotka-na-saitove');
    expect(init!.status).toBe(301);
  });

  it('redirects a blank search to /katalog with 302', async () => {
    const { ctrl, init } = setup({});
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/tarsene?q=%20');
    expect(TestBed.inject(Location_).path()).toBe('/katalog');
    expect(init!.status).toBe(302);
    ctrl.match((r) => r.url === '/api/products').forEach((r) => r.flush(LISTING()));
  });
});
