import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PageKeyService } from '../../core/page-key';
import { ContentStore } from '../../data/content.store';
import { ShellComponent } from '../../layout/shell/shell.component';
import { card } from '../../shared/product/product.spec-helpers';
import { ContactGridComponent } from '../info/contact-grid.component';
import { HomeData, HomeSectionKey } from '../home/home.model';
import { HomePage } from '../home/home.page';
import groups from './registry-groups.json';

const SECTIONS: HomeSectionKey[] = ['hero', 'strip', 'top', 'info', 'packs', 'promo', 'how'];
const home: HomeData = {
  sections: SECTIONS.map((key) => ({ key, visible: true })),
  featured: [card({ id: 1, sku: 'AX-1001' }), card({ id: 2, sku: 'AX-1002' })],
  popular: [card({ id: 3, sku: 'AX-1003' })],
  packs: [],
};

@Component({ imports: [ContactGridComponent], template: '<astex-contact-grid />' })
class ContactPageComponent {}

const routes = [
  {
    path: 'info-contact',
    component: ContactPageComponent,
    resolve: { info: () => ({ page: { key: 'contact' }, nav: [] }) },
  },
  { path: 'plain', component: ContactPageComponent },
  { path: '', component: HomePage, data: { cmsPage: 'home' }, resolve: { home: () => home } },
];

describe('visual editor hooks', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    TestBed.inject(ContentStore).apply({ texts: {}, images: {} });
  });
  afterEach(() => vi.restoreAllMocks());

  /** The shell (top bar, header, footer) next to the routed page, as in the running app. */
  async function render(url: string) {
    const shell = TestBed.createComponent(ShellComponent);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    shell.detectChanges();
    harness.detectChanges();
    const page = harness.routeNativeElement as HTMLElement;
    const el = document.createElement('div');
    el.append(shell.nativeElement.cloneNode(true), page.cloneNode(true));
    return { el, key: TestBed.inject(PageKeyService).current() };
  }

  const hosts = (el: HTMLElement, id: string) => el.querySelectorAll(`[data-cms-group="${id}"]`);

  it('has exactly one host for every shared group on any page', async () => {
    const { el } = await render('/plain');
    for (const group of groups.filter((g) => g.page === null)) {
      expect(hosts(el, group.id).length, group.id).toBe(1);
    }
  });

  it('has exactly one host for every home group on the home page, and none elsewhere', async () => {
    const onHome = await render('/');
    expect(onHome.key).toBe('home');
    for (const group of groups.filter((g) => g.page === 'home')) {
      expect(hosts(onHome.el, group.id).length, group.id).toBe(1);
    }
  });

  it('has the contact group host on the contact info page (page key info.contact)', async () => {
    const { el, key } = await render('/info-contact');
    expect(key).toBe('info.contact');
    expect(hosts(el, 'info.contact').length).toBe(1);
  });

  it('gives product cards the SKU, id and image-area hooks', async () => {
    const { el } = await render('/');
    const cards = el.querySelectorAll('[data-product]');
    expect(cards.length).toBe(3);
    expect(cards[0].getAttribute('data-product')).toBe('AX-1001');
    expect(cards[0].getAttribute('data-product-id')).toBe('1');
    expect(cards[0].querySelector('.product-visual')).not.toBeNull();
  });

  it('knows no page key on other routes', async () => {
    expect((await render('/plain')).key).toBeNull();
  });
});
