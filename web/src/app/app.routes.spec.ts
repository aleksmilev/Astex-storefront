import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AstexTitleStrategy } from './core/title/astex-title-strategy';
import { routes } from './app.routes';
import { serverRoutes } from './app.routes.server';
import { RenderMode } from '@angular/ssr';

const pages: [string, string][] = [
  ['/', 'Начална страница'],
  ['/katalog', 'Всички продукти'],
  ['/katalog/laptopi', 'Категория'],
  ['/promotsii', 'Промоции'],
  ['/tarsene', 'Резултати от търсене'],
  ['/produkt/x', 'Продукт'],
  ['/paketi', 'Готови офис пакети'],
  ['/izrabotka-na-saitove', 'Изработка на сайтове'],
  ['/info/dostavka', 'Информация'],
  ['/zapitvane', 'Запитване за оферта'],
  ['/kolichka', 'Количка'],
  ['/lyubimi', 'Любими продукти'],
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
  ['/abonament', 'Абонамент'],
  ['/nqma-takava', 'Страницата не е намерена'],
];

describe('routes', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: TitleStrategy, useExisting: AstexTitleStrategy },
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

  it('renders everything else on the server', () => {
    expect(mode('**')).toBe(RenderMode.Server);
    expect(serverRoutes.at(-1)!.path).toBe('**');
  });
});
