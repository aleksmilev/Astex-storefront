import { inject } from '@angular/core';
import { CanActivateFn, RedirectCommand, ResolveFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { HttpStatusService } from '../../core/ssr/http-status.service';
import { CatalogApi } from './catalog-api.service';
import { CategoryHead } from './catalog.model';
import { listingTitle, resolveCategoryOutcome } from './listing-meta';

/**
 * Loads the category head before the page renders. An old slug or a page category redirects (301, query string
 * kept); an unknown or archived one resolves to `null`, and the page renders the 404 page.
 */
export const categoryResolver: ResolveFn<CategoryHead | null | RedirectCommand> = (route) => {
  const status = inject(HttpStatusService);
  const router = inject(Router);
  return inject(CatalogApi)
    .getCategory(route.paramMap.get('categorySlug') ?? '')
    .pipe(
      map((result) => {
        const outcome = resolveCategoryOutcome(result);
        if (outcome.kind === 'render') {
          return outcome.head;
        }
        if (outcome.kind === 'notFound') {
          return null;
        }
        const target = router.parseUrl(outcome.url);
        target.queryParams = { ...route.queryParams };
        return status.redirect(301, target);
      }),
      // An API failure must not look like a missing category to crawlers: show the 404 page, not a redirect.
      catchError(() => of(null)),
    );
};

/** The page title ("Astex – …" is added by the title strategy). */
export const categoryTitle: ResolveFn<string> = (route) =>
  inject(CatalogApi)
    .getCategory(route.paramMap.get('categorySlug') ?? '')
    .pipe(
      map((result) => {
        const head = result.kind === 'listing' ? result.head : null;
        return listingTitle({ kind: 'category', slug: '' }, head);
      }),
      catchError(() => of(listingTitle({ kind: 'category', slug: '' }, null))),
    );

/** An empty or blank search sends the visitor to the full catalog (302), as the header form does. */
export const searchGuard: CanActivateFn = (route) => {
  const q = route.queryParamMap.get('q')?.trim();
  return q ? true : inject(HttpStatusService).redirect(302, '/katalog');
};
