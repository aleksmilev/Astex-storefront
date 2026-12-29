import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { InfoApi } from './info.api';
import { InfoRouteData } from './info.model';

/** Loads the page and the nav before rendering. A failed page request counts as "not found". */
export const infoResolver: ResolveFn<InfoRouteData> = (route) => {
  const api = inject(InfoApi);
  return forkJoin({
    page: api.page(route.paramMap.get('slug') ?? '').pipe(catchError(() => of(null))),
    nav: api.nav(),
  });
};

/** The page title ("Astex – …" is added by the title strategy); the 404 title for an unknown slug. */
export const infoTitle: ResolveFn<string> = (route) =>
  inject(InfoApi)
    .page(route.paramMap.get('slug') ?? '')
    .pipe(
      catchError(() => of(null)),
      map((page) => page?.title ?? 'Страницата не е намерена'),
    );
