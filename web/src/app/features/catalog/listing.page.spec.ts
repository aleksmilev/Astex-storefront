import { Location as Location_ } from '@angular/common';
import { RESPONSE_INIT } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { card } from '../../shared/product/product.spec-helpers';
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
const LISTING = (total = 9, data: object[] = []) => ({
  data,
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

type Reply = [object, number?];
interface Replies {
  category?: Reply;
  /** Called per category request (the redirect tests visit two slugs). */
  categories?: Record<string, Reply>;
  listing?: object;
}

/** Navigates and answers every API request until the navigation settles. */
async function visit(
  harness: RouterTestingHarness,
  ctrl: HttpTestingController,
  url: string,
  replies: Replies = {},
): Promise<{ products: string[] }> {
  const products: string[] = [];
  let done = false;
  const nav = harness.navigateByUrl(url).finally(() => (done = true));
  while (!done) {
    for (const req of ctrl.match(() => true)) {
      const u = req.request.urlWithParams;
      if (req.request.url.startsWith('/api/categories/')) {
        const slug = req.request.url.split('/').pop()!;
        const [body, status = 200] = replies.categories?.[slug] ?? replies.category ?? [HEAD];
        req.flush(body, { status, statusText: 'x' });
      } else {
        products.push(u);
        req.flush(replies.listing ?? LISTING());
      }
    }
    await new Promise((r) => setTimeout(r));
  }
  await nav;
  harness.detectChanges();
  return { products };
}

// jsdom has no scrollIntoView (the page scrolls to the results after a page change).
Element.prototype.scrollIntoView = vi.fn();

describe('ListingPage', () => {
  it('shows the category header, intro and count, and sets title and description', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    const { products } = await visit(harness, ctrl, '/katalog/laptopi');
    expect(products).toEqual(['/api/products?category=laptopi&per_page=24']);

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
    await visit(harness, ctrl, '/promotsii', { listing: LISTING(5) });
    const el = harness.routeNativeElement!;
    expect(el.querySelector('h1')!.textContent).toBe('Промоции');
    expect(el.querySelector('.subtitle')).toBeNull();
    expect(el.querySelector('.intro')).toBeNull();
    expect(el.querySelector('h1')!.hasAttribute('data-cms-category')).toBe(false);
  });

  it('sets canonical and robots: filtered and sorted URLs are noindex with the pool canonical', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    await visit(harness, ctrl, '/katalog/laptopi?marka=dell');
    const canonical = () =>
      document.head.querySelector('link[rel="canonical"]')!.getAttribute('href');
    const robots = () => TestBed.inject(Meta).getTag('name="robots"')?.content;
    expect(canonical()).toBe(`${location.origin}/katalog/laptopi`);
    expect(robots()).toBe('noindex,follow');

    await visit(harness, ctrl, '/katalog/laptopi?stranitsa=2', {
      listing: { ...LISTING(40), meta: { ...LISTING(40).meta, page: 2, last_page: 2 } },
    });
    expect(canonical()).toBe(`${location.origin}/katalog/laptopi?stranitsa=2`);
    expect(robots()).toBeUndefined();
    expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
  });

  it('a search page is noindex with q in the canonical', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    await visit(harness, ctrl, '/tarsene?q=dell');
    expect(document.head.querySelector('link[rel="canonical"]')!.getAttribute('href')).toBe(
      `${location.origin}/tarsene?q=dell`,
    );
    expect(TestBed.inject(Meta).getTag('name="robots"')!.content).toBe('noindex,follow');
  });

  it('search shows the query as the subtitle', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    const { products } = await visit(harness, ctrl, '/tarsene?q=dell');
    expect(products[0]).toContain('q=dell');
    expect(harness.routeNativeElement!.querySelector('.subtitle')!.textContent).toContain(
      'За „dell“',
    );
  });

  it('renders the 404 page and status for an unknown category', async () => {
    const { ctrl, init } = setup({});
    const harness = await RouterTestingHarness.create();
    const { products } = await visit(harness, ctrl, '/katalog/laptopi', {
      category: [{ message: 'x' }, 404],
    });
    expect(harness.routeNativeElement!.querySelector('h1')!.textContent).toBe(
      'Страницата не е намерена',
    );
    expect(init!.status).toBe(404);
    expect(products).toEqual([]);
  });

  it('redirects an old slug with 301 and keeps the query string', async () => {
    const { ctrl, init } = setup({});
    const harness = await RouterTestingHarness.create();
    await visit(harness, ctrl, '/katalog/laptopi?marka=dell', {
      categories: {
        laptopi: [{ message: 'x', redirect: { slug: 'novi-laptopi' } }, 404],
        'novi-laptopi': [{ ...HEAD, slug: 'novi-laptopi' }],
      },
    });
    expect(TestBed.inject(Location_).path()).toBe('/katalog/novi-laptopi?marka=dell');
    expect(init!.status).toBe(301);
  });

  it('redirects a page category with 301', async () => {
    const { ctrl, init } = setup({});
    const harness = await RouterTestingHarness.create();
    await visit(harness, ctrl, '/katalog/laptopi', {
      category: [{ kind: 'page', path: '/izrabotka-na-saitove' }],
    });
    expect(TestBed.inject(Location_).path()).toBe('/izrabotka-na-saitove');
    expect(init!.status).toBe(301);
  });

  it('redirects a blank search to /katalog with 302', async () => {
    const { ctrl, init } = setup({});
    const harness = await RouterTestingHarness.create();
    await visit(harness, ctrl, '/tarsene?q=%20');
    expect(TestBed.inject(Location_).path()).toBe('/katalog');
    expect(init!.status).toBe(302);
  });
});

describe('ListingPage results', () => {
  const cards = (n: number) =>
    Array.from({ length: n }, (_, i) => card({ id: i + 1, sku: `AX-${i}`, slug: `p-${i}` }));

  it('renders a card per product and the banner with its link', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    await visit(harness, ctrl, '/katalog', { listing: LISTING(3, cards(3)) });
    const el = harness.routeNativeElement!;
    expect(el.querySelectorAll('#catalog-grid astex-product-card')).toHaveLength(3);
    expect(el.querySelector('[role=status]')!.textContent).toContain('3 от 9 продукта');
    const banner = el.querySelector('astex-quantity-banner')!;
    expect(banner.textContent).toContain('Нужни са ви 5 или повече бройки от един модел?');
    expect(banner.querySelector('a')!.getAttribute('href')).toBe('/info/kak-rabotim');
  });

  it('shows the empty state without the clear button or the banner when nothing is filtered', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    await visit(harness, ctrl, '/tarsene?q=zzzz', {
      listing: { ...LISTING(0), meta: { ...LISTING(0).meta, pool_total: 0 } },
    });
    const el = harness.routeNativeElement!;
    expect(el.querySelector('astex-empty-state h2')!.textContent).toBe('Няма намерени продукти');
    expect(el.textContent).toContain('Променете филтрите или потърсете друг продукт.');
    expect(el.querySelector('astex-empty-state button')).toBeNull();
    expect(el.querySelector('astex-quantity-banner')).toBeNull();
    expect(el.querySelector('[role=status]')!.textContent).toContain('0 от 0 продукта');
  });

  it('offers "Изчисти филтрите" when filters are active and clears them, keeping the sort', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    await visit(harness, ctrl, '/katalog?marka=dell&sort=tsena-vazh', {
      listing: LISTING(0),
    });
    const el = harness.routeNativeElement!;
    const button = el.querySelector<HTMLButtonElement>('astex-empty-state button')!;
    expect(button.textContent!.trim()).toBe('Изчисти филтрите');
    button.click();
    await clearAll(harness, ctrl);
    expect(TestBed.inject(Location_).path()).toBe('/katalog?sort=tsena-vazh');
  });

  it('changing the sort updates the URL, drops the page and does not add a history entry', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    await visit(harness, ctrl, '/katalog?marka=dell&stranitsa=2', {
      listing: LISTING(30, cards(2)),
    });
    const location = TestBed.inject(Location_);
    const before = history.length;
    const select = harness.routeNativeElement!.querySelector<HTMLSelectElement>('select')!;
    select.value = 'price_asc';
    select.dispatchEvent(new Event('change'));
    await clearAll(harness, ctrl);
    expect(location.path()).toBe('/katalog?marka=dell&sort=tsena-vazh');
    expect(history.length).toBe(before);
  });

  const paged = (page: number, lastPage: number, total: number, data: object[]) => ({
    ...LISTING(total, data),
    meta: { total, pool_total: total, page, per_page: 24, last_page: lastPage, query: null },
  });

  it('renders pagination links that keep the filters; page 1 has no stranitsa', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    await visit(harness, ctrl, '/katalog?marka=dell&stranitsa=2', {
      listing: paged(2, 3, 60, cards(2)),
    });
    const hrefs = [...harness.routeNativeElement!.querySelectorAll('nav.pagination a')].map((a) =>
      a.getAttribute('href'),
    );
    expect(hrefs).toEqual([
      '/katalog?marka=dell',
      '/katalog?marka=dell',
      '/katalog?marka=dell&stranitsa=3',
      '/katalog?marka=dell&stranitsa=3',
    ]);
    expect(
      harness.routeNativeElement!.querySelector('nav.pagination [aria-current="page"]')!
        .textContent,
    ).toBe('2');
  });

  it('shows no pagination for a single page', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    await visit(harness, ctrl, '/katalog', { listing: LISTING(3, cards(3)) });
    expect(harness.routeNativeElement!.querySelector('nav.pagination')).toBeNull();
  });

  it('a page beyond the last one of a non-empty result is the 404 page with status 404', async () => {
    const { ctrl, init } = setup({});
    const harness = await RouterTestingHarness.create();
    await visit(harness, ctrl, '/katalog?stranitsa=99', { listing: paged(99, 2, 34, []) });
    expect(harness.routeNativeElement!.querySelector('h1')!.textContent).toBe(
      'Страницата не е намерена',
    );
    expect(init!.status).toBe(404);
  });

  it.each([
    ['/katalog?stranitsa=abc', '/katalog'],
    ['/katalog?stranitsa=0', '/katalog'],
    ['/katalog?stranitsa=1&marka=dell', '/katalog?marka=dell'],
    ['/katalog?stranitsa=007', '/katalog?stranitsa=7'],
  ])('normalises %s to %s with a redirect', async (url, expected) => {
    const { ctrl, init } = setup({});
    const harness = await RouterTestingHarness.create();
    await visit(harness, ctrl, url, { listing: LISTING(3, cards(3)) });
    expect(TestBed.inject(Location_).path()).toBe(expected);
    expect(init!.status).toBe(301);
  });

  it('the mobile "Филтри" toggle opens and closes the drawer; Escape closes it and refocuses the toggle', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    document.body.appendChild(harness.fixture.nativeElement);
    const facets = [
      { key: 'brand', label: 'Марка', values: [{ value: 'dell', label: 'Dell', count: 2 }] },
    ];
    await visit(harness, ctrl, '/katalog', { listing: { ...LISTING(3, cards(3)), facets } });
    const el = harness.routeNativeElement!;
    const toggle = el.querySelector<HTMLButtonElement>('.mobile-filter')!;
    // Hidden by CSS on wide screens, and jsdom does not focus hidden elements.
    toggle.style.display = 'inline-flex';
    const aside = el.querySelector('#catalog-filters')!;
    expect(toggle.getAttribute('aria-controls')).toBe('catalog-filters');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.textContent!.replace(/\s+/g, ' ').trim()).toBe('Филтри ＋');
    expect(aside.classList.contains('filters-open')).toBe(false);

    toggle.click();
    harness.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.textContent!.replace(/\s+/g, ' ').trim()).toBe('Филтри −');
    expect(aside.classList.contains('filters-open')).toBe(true);

    aside
      .querySelector('input')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    harness.detectChanges();
    expect(aside.classList.contains('filters-open')).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);
  });

  it('the drawer stays open while a filter is toggled', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    const facets = [
      { key: 'brand', label: 'Марка', values: [{ value: 'dell', label: 'Dell', count: 2 }] },
    ];
    await visit(harness, ctrl, '/katalog', { listing: { ...LISTING(3, cards(3)), facets } });
    const el = harness.routeNativeElement!;
    el.querySelector<HTMLButtonElement>('.mobile-filter')!.click();
    harness.detectChanges();
    el.querySelector<HTMLInputElement>('#catalog-filters input')!.click();
    await clearAll(harness, ctrl);
    expect(el.querySelector('#catalog-filters')!.classList.contains('filters-open')).toBe(true);
    expect(el.querySelector('.mobile-filter')!.getAttribute('aria-expanded')).toBe('true');
  });

  it('toggling a brand puts marka in the URL and resets the page', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    const facets = [
      {
        key: 'brand',
        label: 'Марка',
        values: [{ value: 'dell', label: 'Dell', count: 2, active: false }],
      },
    ];
    await visit(harness, ctrl, '/katalog?stranitsa=2', {
      listing: { ...LISTING(30, cards(2)), facets },
    });
    const input =
      harness.routeNativeElement!.querySelector<HTMLInputElement>('#catalog-filters input')!;
    input.click();
    await clearAll(harness, ctrl);
    expect(TestBed.inject(Location_).path()).toBe('/katalog?marka=dell');
  });

  it('removing a chip updates the URL and moves focus to the sort select', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    document.body.appendChild(harness.fixture.nativeElement);
    const facets = [
      {
        key: 'brand',
        label: 'Марка',
        values: [
          { value: 'dell', label: 'Dell', count: 2, active: true },
          { value: 'hp', label: 'HP', count: 2, active: true },
        ],
      },
    ];
    await visit(harness, ctrl, '/katalog?marka=dell,hp&sort=tsena-vazh', {
      listing: { ...LISTING(4, cards(4)), facets },
    });
    const el = harness.routeNativeElement!;
    const chips = [...el.querySelectorAll<HTMLButtonElement>('astex-active-filters button')];
    expect(chips.map((c) => c.getAttribute('aria-label'))).toEqual([
      'Премахни филтър Dell',
      'Премахни филтър HP',
    ]);
    chips[0].focus();
    chips[0].click();
    await clearAll(harness, ctrl);
    expect(TestBed.inject(Location_).path()).toBe('/katalog?marka=hp&sort=tsena-vazh');
    expect(document.activeElement).toBe(el.querySelector('select'));
  });

  it('clearing from the empty state moves focus to the count status', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    document.body.appendChild(harness.fixture.nativeElement);
    await visit(harness, ctrl, '/katalog?marka=dell', { listing: LISTING(0) });
    const el = harness.routeNativeElement!;
    el.querySelector<HTMLButtonElement>('astex-empty-state button')!.click();
    await clearAll(harness, ctrl);
    expect(TestBed.inject(Location_).path()).toBe('/katalog');
    expect(document.activeElement).toBe(el.querySelector('[role=status]'));
  });

  it('"Изчисти" in the sidebar removes the filters and keeps the sort', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    await visit(harness, ctrl, '/katalog?marka=dell&nalichnost=v-nalichnost&sort=tsena-nizh', {
      listing: LISTING(3, cards(3)),
    });
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('#catalog-filters .text-button')!
      .click();
    await clearAll(harness, ctrl);
    expect(TestBed.inject(Location_).path()).toBe('/katalog?sort=tsena-nizh');
  });

  it('marks the results busy while a navigation is under way', async () => {
    const { ctrl } = setup();
    const harness = await RouterTestingHarness.create();
    await visit(harness, ctrl, '/katalog', { listing: LISTING(3, cards(3)) });
    const results = () => harness.routeNativeElement!.querySelector('#catalog-results')!;
    expect(results().getAttribute('aria-busy')).toBe('false');

    const select = harness.routeNativeElement!.querySelector<HTMLSelectElement>('select')!;
    select.value = 'price_desc';
    select.dispatchEvent(new Event('change'));
    const pending = await vi.waitFor(() => ctrl.expectOne((r) => r.url === '/api/products'));
    harness.detectChanges();
    expect(results().getAttribute('aria-busy')).toBe('true');
    expect(results().classList.contains('is-loading')).toBe(true);
    // The old cards stay on screen until the new response arrives.
    expect(results().querySelectorAll('astex-product-card')).toHaveLength(3);

    pending.flush(LISTING(3, cards(3)));
    await clearAll(harness, ctrl);
    expect(results().getAttribute('aria-busy')).toBe('false');
  });
});

/** Answers pending listing requests until the router is idle. */
async function clearAll(harness: RouterTestingHarness, ctrl: HttpTestingController) {
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r));
    ctrl.match((r) => r.url === '/api/products').forEach((r) => r.flush(LISTING(3)));
  }
  harness.detectChanges();
}
