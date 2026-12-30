import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CatalogApi } from './catalog-api.service';
import { CategoryResult, ListingResponse } from './catalog.model';
import { emptyListingState } from './listing-query';

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return { api: TestBed.inject(CatalogApi), ctrl: TestBed.inject(HttpTestingController) };
}

describe('CatalogApi', () => {
  it('requests the listing with API params and maps the facets', () => {
    const { api, ctrl } = setup();
    let result: ListingResponse | undefined;
    api
      .listProducts(
        { kind: 'category', slug: 'laptopi' },
        { ...emptyListingState(), brand: ['dell'], attr: { ram_gb: ['16'] } },
      )
      .subscribe((r) => (result = r));

    const req = ctrl.expectOne((r) => r.url === '/api/products');
    expect(req.request.params.get('category')).toBe('laptopi');
    expect(req.request.params.getAll('brand[]')).toEqual(['dell']);
    expect(req.request.params.getAll('attr[ram_gb][]')).toEqual(['16']);
    expect(req.request.params.get('per_page')).toBe('24');
    req.flush({
      data: [],
      facets: [
        {
          key: 'brand',
          label: 'Марка',
          values: [{ value: 'dell', label: 'Dell', count: 3, active: true }],
        },
        {
          key: 'attr.ram_gb',
          label: 'Памет (RAM)',
          values: [{ value: '16', label: '16 GB', count: 6 }],
        },
      ],
      meta: {
        total: 3,
        pool_total: 9,
        page: 1,
        per_page: 24,
        last_page: 1,
        query: null,
        pool: 'category',
      },
    });

    expect(result?.facets.map((f) => [f.key, f.kind])).toEqual([
      ['brand', 'brand'],
      ['attr.ram_gb', 'attribute'],
    ]);
    expect(result?.facets[0].values[0]).toEqual({
      value: 'dell',
      label: 'Dell',
      count: 3,
      in_pool: true,
    });
    expect(result?.meta).toEqual({
      total: 3,
      pool_total: 9,
      page: 1,
      per_page: 24,
      last_page: 1,
      query: null,
    });
  });

  const category = (status: number, body: object): CategoryResult | undefined => {
    const { api, ctrl } = setup();
    let result: CategoryResult | undefined;
    api.getCategory('laptopi').subscribe((r) => (result = r));
    ctrl.expectOne('/api/categories/laptopi').flush(body, { status, statusText: 'x' });
    return result;
  };

  it('returns the head of a listing category', () => {
    const head = {
      id: 1,
      name: 'Лаптопи',
      slug: 'laptopi',
      description: null,
      meta_title: null,
      meta_description: null,
      attributes: [{ key: 'cpu', label: 'Процесор' }],
      product_count: 9,
    };
    expect(category(200, { kind: 'listing', ...head })).toEqual({ kind: 'listing', head });
  });

  it('returns the path of a page category', () => {
    expect(category(200, { kind: 'page', path: '/izrabotka-na-saitove' })).toEqual({
      kind: 'page',
      path: '/izrabotka-na-saitove',
    });
  });

  it('turns a 404 with a redirect hint into renamed', () => {
    expect(category(404, { message: 'x', redirect: { slug: 'novi-laptopi' } })).toEqual({
      kind: 'renamed',
      slug: 'novi-laptopi',
    });
  });

  it('turns a plain 404 into missing', () => {
    expect(category(404, { message: 'x' })).toEqual({ kind: 'missing' });
  });

  it('rethrows other errors', () => {
    const { api, ctrl } = setup();
    let status = 0;
    api.getCategory('laptopi').subscribe({ error: (e) => (status = e.status) });
    ctrl.expectOne('/api/categories/laptopi').flush({}, { status: 500, statusText: 'x' });
    expect(status).toBe(500);
  });

  it('asks for recommendations with the excluded ids and unwraps the cards', () => {
    const { api, ctrl } = setup();
    let cards: unknown;
    api.recommended([3, 1]).subscribe((c) => (cards = c));
    const req = ctrl.expectOne((r) => r.url === '/api/products/recommended');
    expect(req.request.params.getAll('exclude[]')).toEqual(['3', '1']);
    req.flush({ data: [{ id: 2 }] });
    expect(cards).toEqual([{ id: 2 }]);
  });

  it('asks for recommendations without params when nothing is excluded', () => {
    const { api, ctrl } = setup();
    api.recommended().subscribe();
    const req = ctrl.expectOne((r) => r.url === '/api/products/recommended');
    expect(req.request.params.keys()).toEqual([]);
    req.flush({ data: [] });
  });
});
