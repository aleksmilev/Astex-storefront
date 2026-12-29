import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ContentStore } from '../../data/content.store';
import { MenuStore } from '../../data/menu.store';
import { card } from '../../shared/product/product.spec-helpers';
import { HomeData, HomeSectionKey } from './home.model';
import { HomePage } from './home.page';

@Component({
  selector: 'astex-test-host',
  imports: [HomePage],
  template: '<astex-home-page [home]="data" />',
})
class HostComponent {
  data: HomeData | null = null;
}

const SECTIONS: HomeSectionKey[] = ['hero', 'strip', 'top', 'info', 'packs', 'promo', 'how'];
const pack = (id: number) => ({
  id,
  title: `Пакет ${id}`,
  seats: '5 работни места',
  image: { url: '/p.webp', alt: 'Офис' },
  items: ['a'],
  note: 'n',
  cta_label: 'Поискай оферта за пакета',
});

function data(over: Partial<HomeData> = {}): HomeData {
  return {
    sections: SECTIONS.map((key) => ({ key, visible: true })),
    featured: Array.from({ length: 8 }, (_, i) => card({ id: i + 1 })),
    popular: Array.from({ length: 4 }, (_, i) => card({ id: i + 20 })),
    packs: [pack(1), pack(2), pack(3)],
    ...over,
  };
}

function render(home: HomeData) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  TestBed.inject(ContentStore).apply({
    texts: {
      'home.hero.title': 'Техника за работа.\nИ за всеки ден.',
      'home.hero.lead': 'Лид',
      'home.hero.cta': 'Разгледай продуктите',
      'home.hero.cta2': 'Поискай оферта',
      'home.hero.note': 'Бележка',
      'home.top.title': 'Топ продукти за офиса',
      'home.top.link': 'Виж всички продукти',
      'home.promo.title': 'Промоции',
      'home.promo.link': 'Виж всички промоции',
      'home.packs.title': 'Готови пакети за офис',
      'home.packs.note': 'Съставът се променя според нуждите ви',
      'home.how.title': 'Как работим с фирми',
      'home.strip.1.t': 'Оферта за фирми',
    },
    images: {
      'home.hero': { url: '/hero.jpg', alt: 'Работно пространство' },
      'home.info.0': { url: '/s.png', alt: 'Софтуер' },
    },
  });
  TestBed.inject(MenuStore)['data'].set({
    groups: [],
    categories: [
      {
        name: 'Лаптопи',
        slug: 'laptopi',
        kind: 'listing',
        icon: 'laptop',
        path: '/katalog/laptopi',
        product_count: 9,
      },
      {
        name: 'Монитори',
        slug: 'monitori',
        kind: 'listing',
        icon: null,
        path: '/katalog/monitori',
        product_count: 4,
      },
    ],
  });
  const fixture = TestBed.createComponent(HostComponent);
  fixture.componentInstance.data = home;
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const order = (el: HTMLElement) =>
  Array.from(el.querySelector('astex-home-page')!.children).map((c) => c.tagName.toLowerCase());

describe('HomePage', () => {
  beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => vi.restoreAllMocks());

  it('renders the sections in the order the API gives', () => {
    const el = render(
      data({
        sections: ['how', 'hero', 'top'].map((key) => ({
          key: key as HomeSectionKey,
          visible: true,
        })),
      }),
    );
    expect(order(el)).toEqual(['astex-how', 'astex-hero-row', 'astex-products-section']);
  });

  it('skips hidden sections; hiding hero also hides the aside', () => {
    const el = render(
      data({
        sections: SECTIONS.map((key) => ({ key, visible: key !== 'hero' && key !== 'promo' })),
      }),
    );
    expect(el.querySelector('astex-hero-row')).toBeNull();
    expect(el.querySelector('aside')).toBeNull();
    expect(el.querySelector('h1')).toBeNull();
    expect(el.querySelector('[data-cms-group="home.promo"]')).toBeNull();
    expect(el.querySelector('astex-strip')).not.toBeNull();
  });

  it('renders cards for featured and popular and 3 packs', () => {
    const el = render(data());
    expect(el.querySelectorAll('[data-cms-group="home.top"] astex-product-card').length).toBe(8);
    expect(el.querySelectorAll('[data-cms-group="home.promo"] astex-product-card').length).toBe(4);
    expect(el.querySelectorAll('astex-pack-card').length).toBe(3);
  });

  it('shows the aside categories with icons, the hero title with <br>, the CTAs and the LCP image', () => {
    const el = render(data());
    const links = Array.from(el.querySelectorAll('aside a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/katalog/laptopi',
      '/katalog/monitori',
    ]);
    expect(links[0].textContent).toContain('Лаптопи');
    expect(el.querySelector('aside')!.getAttribute('aria-label')).toBe('Категории');
    const h1 = el.querySelector('h1')!;
    expect(h1.querySelectorAll('br').length).toBe(1);
    expect(h1.textContent!.replace(/\s+/g, ' ').trim()).toBe('Техника за работа. И за всеки ден.');
    expect(el.querySelector('.hero')!.getAttribute('data-cms-group')).toBe('home.hero');
    expect(el.querySelector('a[href="/katalog"]')!.textContent).toBe('Разгледай продуктите');
    expect(el.querySelector('.quote')!.getAttribute('href')).toBe('/zapitvane');
    const img = el.querySelector('img.image')!;
    expect(img.getAttribute('loading')).toBe('eager');
    expect(img.getAttribute('fetchpriority')).toBe('high');
  });

  it('section heads link to the listings, with the data-cms-group hosts', () => {
    const el = render(data());
    expect(el.querySelector('[data-cms-group="home.top"] .more')!.getAttribute('href')).toBe(
      '/katalog',
    );
    expect(el.querySelector('[data-cms-group="home.promo"] .more')!.getAttribute('href')).toBe(
      '/promotsii',
    );
    for (const g of ['home.strip', 'home.info.0', 'home.info.1', 'home.packs', 'home.how']) {
      expect(el.querySelector(`[data-cms-group="${g}"]`), g).not.toBeNull();
    }
    expect(el.querySelectorAll('astex-strip .tile').length).toBe(5);
    expect(el.querySelectorAll('astex-how .step').length).toBe(4);
    expect(el.querySelector('.promo.lime .cta')!.getAttribute('href')).toBe(
      '/katalog/softuer-i-litsenzi',
    );
  });

  it('renders nothing (and does not crash) when the API call failed', () => {
    const el = render(null as unknown as HomeData);
    expect(el.querySelector('astex-hero-row')).toBeNull();
  });
});
