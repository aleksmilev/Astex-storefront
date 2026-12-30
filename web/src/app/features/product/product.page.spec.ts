import { Component, Input, Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { RESPONSE_INIT } from '@angular/core';
import { By, Meta } from '@angular/platform-browser';
import { ProductBuyBoxComponent } from './product-buy-box.component';
import { AstexTitleStrategy } from '../../core/title/astex-title-strategy';
import { productResolver, productTitle } from './product.resolvers';
import { ProductPage } from './product.page';
import { PRODUCT_QUESTION_COMPONENT, ProductQuestionInput } from './product-question.token';
import { ProductDetail } from './product.model';

@Component({
  selector: 'astex-dummy-question',
  template: '{{ product.name }}|{{ product.sku }}|{{ product.id }}',
})
class DummyQuestionComponent {
  @Input() product!: ProductQuestionInput;
}

@Component({ selector: 'astex-test-blank', template: '' })
class BlankComponent {}

const product = {
  id: 7,
  sku: 'AX-1001',
  slug: 'lenovo-ax-1001',
  name: 'Lenovo ThinkPad E16',
  brand: { name: 'Lenovo', slug: 'lenovo' },
  category: { name: 'Лаптопи', slug: 'laptopi' },
  price: { selling: { ex_vat: 68900, inc_vat: 82680 }, regular: null, promo: false, badge: null },
  images: [
    {
      alt: 'a',
      thumb: '/t.webp',
      card: '/c.webp',
      full: '/storage/p/1-full.webp',
      width: 1,
      height: 1,
    },
  ],
  spec_lines: [],
  option_groups: [],
  spec_table: [],
  related: [],
  description: '',
  warranty: null,
  in_stock: true,
} as unknown as ProductDetail;

function setup(init: ResponseInit = { status: 200 }, extra: Provider[] = []) {
  TestBed.configureTestingModule({
    providers: [
      ...extra,
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: RESPONSE_INIT, useValue: init },
      { provide: TitleStrategy, useExisting: AstexTitleStrategy },
      provideRouter(
        [
          {
            path: 'produkt/:slug',
            title: productTitle,
            component: ProductPage,
            resolve: { product: productResolver },
          },
          { path: '**', component: BlankComponent },
        ],
        withComponentInputBinding(),
      ),
    ],
  });
  return {
    ctrl: TestBed.inject(HttpTestingController),
    init,
  };
}

/** Starts a navigation, answers the product request(s), and waits until it settles. */
async function open(
  url: string,
  ctrl: HttpTestingController,
  reply: { body: object; status?: number },
) {
  const harness = await RouterTestingHarness.create();
  const nav = harness.navigateByUrl(url);
  await vi.waitFor(() => {
    const req = ctrl.expectOne((r) => r.url.startsWith('/api/products/'));
    if (reply.status && reply.status >= 400) {
      req.flush(reply.body, { status: reply.status, statusText: 'err' });
    } else {
      req.flush(reply.body);
    }
  });
  await nav;
  harness.detectChanges();
  return harness;
}

describe('ProductPage', () => {
  it('renders the breadcrumb, the data attribute and the title for a product', async () => {
    const { ctrl, init } = setup();
    const harness = await open('/produkt/lenovo-ax-1001', ctrl, { body: product });
    const el = harness.routeNativeElement as HTMLElement;

    expect(init.status).toBe(200);
    expect(el.querySelector('[data-product-id="7"]')).not.toBeNull();
    const links = [...el.querySelectorAll('astex-breadcrumb a')].map((a) => [
      a.textContent!.trim(),
      a.getAttribute('href'),
    ]);
    expect(links).toEqual([
      ['Начало', '/'],
      ['Лаптопи', '/katalog/laptopi'],
    ]);
    expect(el.querySelector('astex-breadcrumb .current')!.textContent).toContain(
      'Lenovo ThinkPad E16',
    );
    for (const id of ['spec', 'desc', 'ship', 'product-question']) {
      expect(el.querySelector('#' + id)).not.toBeNull();
    }
    expect(el.querySelector('#more')).toBeNull(); // no related products in the fixture
    expect(TestBed.inject(Title).getTitle()).toBe('Astex – Lenovo ThinkPad E16');
    expect(TestBed.inject(Meta).getTag('name="robots"')).toBeNull();
  });

  it('shows the not-found panel with status 404 and noindex, without the detail sections', async () => {
    const { ctrl, init } = setup();
    const harness = await open('/produkt/nyama', ctrl, {
      body: { message: 'Продуктът не е наличен.' },
      status: 404,
    });
    const el = harness.routeNativeElement as HTMLElement;

    expect(init.status).toBe(404);
    expect(el.querySelector('h2')!.textContent).toBe('Продуктът не е наличен');
    expect(el.textContent).toContain('Този продукт е премахнат или не съществува.');
    const cta = el.querySelector('a.btn, a[astexBtn]') as HTMLAnchorElement;
    expect(cta.textContent!.trim()).toBe('Към каталога');
    expect(cta.getAttribute('href')).toBe('/katalog');
    expect(el.querySelector('astex-breadcrumb .current')!.textContent).toBe(
      'Продуктът не е наличен',
    );
    for (const id of ['spec', 'desc', 'ship', 'more', 'product-question']) {
      expect(el.querySelector('#' + id)).toBeNull();
    }
    expect(el.querySelector('[data-product-id]')).toBeNull();
    expect(TestBed.inject(Title).getTitle()).toBe('Astex – Продуктът не е наличен');
    expect(TestBed.inject(Meta).getTag('name="robots"')!.content).toBe('noindex');
  });

  it('redirects a renamed product with 301 to the new slug', async () => {
    const { ctrl, init } = setup();
    const harness = await RouterTestingHarness.create();
    const nav = harness.navigateByUrl('/produkt/staro-ax-1001');
    await vi.waitFor(() =>
      ctrl
        .expectOne('/api/products/staro-ax-1001')
        .flush(
          { message: 'x', redirect: { slug: 'novo-ax-1001' } },
          { status: 404, statusText: 'nf' },
        ),
    );
    await vi.waitFor(() => ctrl.expectOne('/api/products/novo-ax-1001').flush(product));
    await nav;
    expect(init.status).toBe(301);
    expect(TestBed.inject(Router).url).toBe('/produkt/novo-ax-1001');
  });

  it('re-reads the product when the buy box asks for a reload, and shows not-found if it is gone', async () => {
    const { ctrl } = setup();
    const harness = await open('/produkt/lenovo-ax-1001', ctrl, { body: product });
    const box = harness.fixture.debugElement.query(By.directive(ProductBuyBoxComponent));
    box.componentInstance.reload.emit();
    await vi.waitFor(() =>
      ctrl
        .expectOne('/api/products/lenovo-ax-1001')
        .flush({ message: 'Продуктът не е наличен.' }, { status: 404, statusText: 'nf' }),
    );
    harness.detectChanges();
    expect((harness.routeNativeElement as HTMLElement).querySelector('h2')!.textContent).toBe(
      'Продуктът не е наличен',
    );
  });

  it('renders an empty #product-question slot until segment 12 provides the form', async () => {
    const { ctrl } = setup();
    const harness = await open('/produkt/lenovo-ax-1001', ctrl, { body: product });
    const slot = (harness.routeNativeElement as HTMLElement).querySelector('#product-question')!;
    expect(slot.children).toHaveLength(0);
  });

  it('renders the component from PRODUCT_QUESTION_COMPONENT with the product input', async () => {
    const { ctrl } = setup({ status: 200 }, [
      { provide: PRODUCT_QUESTION_COMPONENT, useValue: DummyQuestionComponent },
    ]);
    const harness = await open('/produkt/lenovo-ax-1001', ctrl, { body: product });
    const slot = (harness.routeNativeElement as HTMLElement).querySelector('#product-question')!;
    expect(slot.querySelector('astex-dummy-question')!.textContent).toBe(
      'Lenovo ThinkPad E16|AX-1001|7',
    );
  });

  describe('SEO', () => {
    const head = (sel: string) => document.head.querySelectorAll(sel);
    afterEach(() => {
      head(
        'link[rel="canonical"], meta[property^="og:"], script[type="application/ld+json"]',
      ).forEach((n) => n.remove());
    });

    it('sets canonical, Open Graph and JSON-LD for a product', async () => {
      const { ctrl } = setup();
      await open('/produkt/lenovo-ax-1001', ctrl, { body: product });
      expect(head('link[rel="canonical"]')).toHaveLength(1);
      expect(head('link[rel="canonical"]')[0].getAttribute('href')).toBe(
        `${location.origin}/produkt/lenovo-ax-1001`,
      );
      const og = (n: string) =>
        document.head.querySelector(`meta[property="og:${n}"]`)?.getAttribute('content');
      expect(og('type')).toBe('product');
      expect(og('title')).toBe('Lenovo ThinkPad E16');
      expect(og('image')).toBe(`${location.origin}/storage/p/1-full.webp`);
      expect(og('url')).toBe(`${location.origin}/produkt/lenovo-ax-1001`);
      const ld = JSON.parse(document.head.querySelector('script[data-ld="product"]')!.textContent!);
      expect(ld.map((b: { '@type': string }) => b['@type'])).toEqual(['Product', 'BreadcrumbList']);
      expect(document.head.querySelector('meta[name="description"]')).not.toBeNull();
    });

    it('has no canonical, Open Graph or JSON-LD on the not-found page', async () => {
      const { ctrl } = setup();
      await open('/produkt/nyama', ctrl, { body: { message: 'x' }, status: 404 });
      expect(head('link[rel="canonical"]')).toHaveLength(0);
      expect(head('meta[property^="og:"]')).toHaveLength(0);
      expect(head('script[type="application/ld+json"]')).toHaveLength(0);
    });

    it('replaces the tags when navigating between two products (no duplicates)', async () => {
      const { ctrl } = setup();
      const harness = await open('/produkt/lenovo-ax-1001', ctrl, { body: product });
      const nav = harness.navigateByUrl('/produkt/dell-ax-1004');
      await vi.waitFor(() =>
        ctrl
          .expectOne('/api/products/dell-ax-1004')
          .flush({ ...product, slug: 'dell-ax-1004', name: 'Dell' }),
      );
      await nav;
      harness.detectChanges();
      expect(head('link[rel="canonical"]')).toHaveLength(1);
      expect(head('link[rel="canonical"]')[0].getAttribute('href')).toContain(
        '/produkt/dell-ax-1004',
      );
      expect(head('meta[property="og:title"]')).toHaveLength(1);
      expect(head('script[data-ld="product"]')).toHaveLength(1);
      expect(head('script[data-ld="product"]')[0].textContent).toContain('dell-ax-1004');
    });

    it('removes the tags when leaving the product page', async () => {
      const { ctrl } = setup();
      const harness = await open('/produkt/lenovo-ax-1001', ctrl, { body: product });
      await harness.navigateByUrl('/nigde');
      expect(head('link[rel="canonical"]')).toHaveLength(0);
      expect(head('script[type="application/ld+json"]')).toHaveLength(0);
    });
  });
});
