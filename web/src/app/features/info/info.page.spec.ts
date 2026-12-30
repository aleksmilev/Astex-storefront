import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, RESPONSE_INIT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ContentStore } from '../../data/content.store';
import { InfoPage } from './info.page';
import { InfoPageData, InfoRouteData } from './info.model';

@Component({
  selector: 'astex-test-host',
  imports: [InfoPage],
  template: '<astex-info-page [info]="data" />',
})
class HostComponent {
  data: InfoRouteData | null = null;
}

@Component({ selector: 'astex-test-blank', template: '' })
class BlankComponent {}

const NAV = [
  {
    name: 'За Astex',
    pages: [
      { key: 'about', slug: 'za-nas', title: 'За нас' },
      { key: 'contact', slug: 'kontakti', title: 'Контакти' },
    ],
  },
  { name: 'Решения за фирми', pages: [{ key: 'services', slug: 'uslugi', title: 'Услуги' }] },
];

const page = (over: Partial<InfoPageData> = {}): InfoPageData => ({
  key: 'about',
  slug: 'za-nas',
  title: 'За нас',
  lead: 'Водещият текст',
  photo: null,
  sections: [{ heading: 'Първа', html: '<p>Текст <a href="/katalog">каталога</a></p>' }],
  ...over,
});

function render(
  data: InfoRouteData | null,
  url = '/info/za-nas',
  init: ResponseInit = { status: 200 },
) {
  TestBed.configureTestingModule({
    imports: [HostComponent],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: RESPONSE_INIT, useValue: init },
      provideRouter([
        { path: 'info/:slug', component: BlankComponent },
        { path: 'katalog', component: BlankComponent },
        { path: 'zapitvane', component: BlankComponent },
        { path: '**', component: BlankComponent },
      ]),
    ],
  });
  const content = TestBed.inject(ContentStore);
  content.apply({
    texts: {
      'shared.phone': '+359 2 111 22 33',
      'shared.email': 'sales@astex.test',
      'info.contact.support_email': 'it@astex.test',
      'info.contact.support_hours': 'Пон–Пет 9–18',
      'shared.address': 'София, ул. Тест 1',
      'info.contact.address_note': 'Само с уговорка',
      'shared.company': 'Астекс ЕООД',
      'shared.eik': '123456789',
    },
    images: {},
  });
  const router = TestBed.inject(Router);
  const fixture = TestBed.createComponent(HostComponent);
  fixture.componentInstance.data = data;
  return router.navigateByUrl(url).then(() => {
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, router };
  });
}

describe('InfoPage', () => {
  it('renders the title, lead, sections and the nav groups with aria-current', async () => {
    const { el } = await render({ page: page(), nav: NAV });
    expect(el.querySelector('h1')?.textContent).toBe('За нас');
    expect(el.querySelector('.info-lead')?.textContent).toContain('Водещият текст');
    expect(el.querySelector('.info-content h2')?.textContent).toBe('Първа');
    expect([...el.querySelectorAll('.info-nav h3')].map((h) => h.textContent)).toEqual([
      'За Astex',
      'Решения за фирми',
    ]);
    const current = el.querySelectorAll('.info-nav a[aria-current="page"]');
    expect(current.length).toBe(1);
    expect(current[0].textContent?.trim()).toBe('За нас');
    expect(el.querySelector('.info-nav .info-quote')?.getAttribute('href')).toBe('/zapitvane');
  });

  it('contact shows the grid from the content store instead of the first section, plus the contact form', async () => {
    const { el } = await render({
      page: page({ key: 'contact', slug: 'kontakti', title: 'Контакти' }),
      nav: NAV,
    });
    const grid = el.querySelector('astex-contact-grid');
    expect(grid?.getAttribute('data-cms-group')).toBe('info.contact');
    expect(grid?.querySelectorAll('.panel').length).toBe(4);
    expect(grid?.textContent).toContain('+359 2 111 22 33');
    expect(grid?.textContent).toContain('ЕИК: 123456789');
    expect(el.querySelector('.info-content [innerHTML]')).toBeNull();
    const headings = [...el.querySelectorAll('.info-content h2')].map((h) => h.textContent);
    expect(headings).toContain('Изпратете съобщение');
    expect(el.querySelector('astex-contact-form form')).not.toBeNull();
  });

  it('services and how show their buttons', async () => {
    const services = await render({ page: page({ key: 'services' }), nav: NAV });
    const btn = services.el.querySelector('.info-actions a');
    expect(btn?.textContent).toContain('Разгледайте пакетите за сайтове');
    expect(btn?.getAttribute('href')).toBe('/izrabotka-na-saitove');
    TestBed.resetTestingModule();

    const how = await render({ page: page({ key: 'how' }), nav: NAV });
    const links = [...how.el.querySelectorAll('.info-actions a')].map((a) =>
      a.getAttribute('href'),
    );
    expect(links).toEqual(['/katalog', '/zapitvane']);
  });

  it('an unknown slug renders the 404 page and sets the status', async () => {
    const init: ResponseInit = { status: 200 };
    const { el } = await render({ page: null, nav: NAV }, '/info/nyama', init);
    expect(el.textContent).toContain('Страницата не е намерена');
    expect(el.querySelector('.info-layout')).toBeNull();
    expect(init.status).toBe(404);
  });

  it('internal links in the content use the router; modifier keys do not', async () => {
    const { fixture, el, router } = await render({ page: page(), nav: NAV });
    const nav = vi.spyOn(router, 'navigateByUrl');
    const link = el.querySelector<HTMLAnchorElement>('.info-content a[href="/katalog"]')!;
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    expect(nav).toHaveBeenCalledWith('/katalog');
    nav.mockClear();
    const ctrl = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      button: 0,
      ctrlKey: true,
    });
    // Runs after the directive (document is later in the bubble path); stops jsdom from "navigating".
    let preventedByDirective: boolean | undefined;
    const record = (e: Event) => {
      preventedByDirective = e.defaultPrevented;
      e.preventDefault();
    };
    document.addEventListener('click', record);
    link.dispatchEvent(ctrl);
    document.removeEventListener('click', record);
    expect(nav).not.toHaveBeenCalled();
    expect(preventedByDirective).toBe(false);
    fixture.destroy();
  });

  it('shows the draft notice only while the page needs legal review', async () => {
    const draft = await render({ page: { ...page(), needs_legal_review: true }, nav: NAV });
    expect(draft.el.querySelector('.info-draft')?.textContent).toBe(
      'Проект – предстои правна проверка.',
    );
    TestBed.resetTestingModule();
    const final = await render({ page: { ...page(), needs_legal_review: false }, nav: NAV });
    expect(final.el.querySelector('.info-draft')).toBeNull();
  });
});
