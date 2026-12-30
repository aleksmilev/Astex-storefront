import { signal } from '@angular/core';
import { SessionStore } from './data/session.store';
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AstexTitleStrategy } from './core/title/astex-title-strategy';
import { HIDE_NEWSLETTER_PATHS, newsletterData, routes } from './app.routes';
import { serverRoutes } from './app.routes.server';
import { RenderMode } from '@angular/ssr';
import { ProductQuestionFormComponent } from './features/product/product-question-form.component';
import { PRODUCT_QUESTION_COMPONENT } from './features/product/product-question.token';

// The listing pages (/katalog, /katalog/:slug, /promotsii, /tarsene) and /produkt/:slug need the API: see
// features/catalog and features/product.
const pages: [string, string][] = [
  ['/zapitvane', 'Запитване за оферта'],
  ['/kolichka', 'Количка'],
  ['/porachka', 'Поръчка'],
  ['/porachka/potvardena', 'Поръчка потвърдена'],
  ['/vhod', 'Вход'],
  ['/registratsia', 'Регистрация'],
  ['/zabravena-parola', 'Забравена парола'],
  ['/nova-parola', 'Нова парола'],
  ['/profil', 'Моят профил'],
  ['/profil/danni', 'Моят профил'],
  ['/profil/porachki', 'Моят профил'],
  ['/profil/porachki/AX-1', 'Моят профил'],
  ['/nqma-takava', 'Страницата не е намерена'],
];

describe('routes', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: TitleStrategy, useExisting: AstexTitleStrategy },
        // The guest-only auth pages wait for the session to answer: here it is ready, and nobody is signed in.
        { provide: SessionStore, useValue: { ready: signal(true), signedIn: signal(false) } },
      ],
    }),
  );

  it.each(pages)('%s shows the h1 "%s" and the document title', async (url, heading) => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    expect(harness.routeNativeElement!.querySelector('h1')!.textContent).toBe(heading);
    expect(TestBed.inject(Title).getTitle()).toBe(`Astex – ${heading}`);
    expect(TestBed.inject(Location).path()).toBe(url === '/' ? '' : url);
  });

  it('/lyubimi shows the h1 «Любими продукти» under the document title «Astex – Любими»', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/lyubimi');
    expect(harness.routeNativeElement!.querySelector('h1')!.textContent).toBe('Любими продукти');
    expect(TestBed.inject(Title).getTitle()).toBe('Astex – Любими');
  });
});

describe('/paketi route', () => {
  it('shows the h1 «Готови офис пакети» under the document title «Astex – Готови пакети»', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: TitleStrategy, useExisting: AstexTitleStrategy },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/paketi');
    expect(harness.routeNativeElement!.querySelector('h1')!.textContent).toBe('Готови офис пакети');
    expect(TestBed.inject(Title).getTitle()).toBe('Astex – Готови пакети');
  });
});

describe('/izrabotka-na-saitove route', () => {
  it('shows the h1 «Изработка на сайтове и онлайн магазини» under the title «Astex – Изработка на сайтове»', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: TitleStrategy, useExisting: AstexTitleStrategy },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/izrabotka-na-saitove');
    expect(harness.routeNativeElement!.querySelector('h1')!.textContent).toBe(
      'Изработка на сайтове и онлайн магазини',
    );
    expect(TestBed.inject(Title).getTitle()).toBe('Astex – Изработка на сайтове');
  });
});

describe('/produkt/:slug route', () => {
  it('provides the question form through PRODUCT_QUESTION_COMPONENT', () => {
    const route = routes.find((r) => r.path === 'produkt/:slug')!;
    const provider = (route.providers as { provide: unknown; useValue: unknown }[]).find(
      (p) => p.provide === PRODUCT_QUESTION_COMPONENT,
    );
    expect(provider?.useValue).toBe(ProductQuestionFormComponent);
  });
});

describe('server routes', () => {
  const mode = (path: string) => serverRoutes.find((r) => r.path === path)?.renderMode;

  it('client-renders every personal page', () => {
    for (const p of [
      'zapitvane',
      'kolichka',
      'lyubimi',
      'porachka',
      'porachka/**',
      'vhod',
      'registratsia',
      'zabravena-parola',
      'nova-parola',
      'profil',
      'profil/**',
      'abonament',
    ]) {
      expect(mode(p), p).toBe(RenderMode.Client);
    }
  });

  it('renders the listing pages on the server', () => {
    for (const p of ['katalog', 'katalog/:categorySlug', 'promotsii', 'tarsene']) {
      expect(mode(p), p).toBe(RenderMode.Server);
    }
  });

  it('renders everything else on the server', () => {
    expect(mode('**')).toBe(RenderMode.Server);
    expect(serverRoutes.at(-1)!.path).toBe('**');
  });

  it('flags the cart, account and checkout pages to hide the newsletter band', () => {
    for (const path of HIDE_NEWSLETTER_PATHS) {
      expect(newsletterData(path)).toEqual({ hideNewsletter: true });
      expect(newsletterData(`${path}/x`)).toEqual({ hideNewsletter: true });
      expect(routes.some((r) => r.path === path)).toBe(true);
    }
    expect(newsletterData('katalog')).toEqual({});
    expect(newsletterData('abonament')).toEqual({});
  });
});
