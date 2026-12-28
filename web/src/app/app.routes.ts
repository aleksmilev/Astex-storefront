import { isDevMode } from '@angular/core';
import { Route, Routes } from '@angular/router';

const stub = () => import('./pages/stub/stub-page.component').then((m) => m.StubPageComponent);

/** A placeholder page: the h1 and the document title are the same Bulgarian text. */
const page = (path: string, title: string, children?: Routes): Route => ({
  path,
  title,
  loadComponent: stub,
  data: { heading: title },
  ...(children ? { children } : {}),
});

// URL map from general plan §8. Real pages replace the stubs in later segments.
// Keep app.routes.server.ts in step: personal pages are client-rendered.
export const routes: Routes = [
  // Dev-only UI gallery (see src/app/dev). Not registered in production builds.
  ...(isDevMode()
    ? [
        {
          path: '__ui',
          loadComponent: () =>
            import('./dev/ui-gallery.component').then((m) => m.UiGalleryComponent),
        },
      ]
    : []),
  page('', 'Начална страница'),
  page('katalog', 'Всички продукти'),
  page('katalog/:categorySlug', 'Категория'),
  page('promotsii', 'Промоции'),
  page('tarsene', 'Резултати от търсене'),
  page('produkt/:slug', 'Продукт'),
  page('paketi', 'Готови офис пакети'),
  page('izrabotka-na-saitove', 'Изработка на сайтове'),
  page('info/:slug', 'Информация'),
  page('zapitvane', 'Запитване за оферта'),
  page('kolichka', 'Количка'),
  page('lyubimi', 'Любими продукти'),
  page('porachka', 'Поръчка'),
  page('porachka/potvardena', 'Поръчка потвърдена'),
  page('vhod', 'Вход'),
  page('registratsia', 'Регистрация'),
  page('zabravena-parola', 'Забравена парола'),
  page('nova-parola', 'Нова парола'),
  {
    path: 'profil',
    children: [
      page('', 'Моят профил'),
      page('danni', 'Моят профил'),
      page('porachki', 'Моят профил'),
      page('porachki/:number', 'Моят профил'),
    ],
  },
  page('abonament', 'Абонамент'),
  {
    path: '**',
    title: 'Страницата не е намерена',
    loadComponent: () =>
      import('./pages/not-found/not-found-page.component').then((m) => m.NotFoundPageComponent),
  },
];
