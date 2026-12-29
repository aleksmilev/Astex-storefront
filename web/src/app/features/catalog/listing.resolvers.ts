import { inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  RedirectCommand,
  ResolveFn,
  Router,
} from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { HttpStatusService } from '../../core/ssr/http-status.service';
import { CatalogApi } from './catalog-api.service';
import { CategoryHead, ListingData, Pool } from './catalog.model';
import { parseListingUrl, parsePage } from './listing-query';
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

/** The pool of a listing route: `data.pool` plus the category slug or the search text. */
export function poolOf(route: ActivatedRouteSnapshot): Pool {
  switch (route.data['pool']) {
    case 'category':
      return { kind: 'category', slug: route.paramMap.get('categorySlug') ?? '' };
    case 'search':
      return { kind: 'search', q: (route.queryParamMap.get('q') ?? '').trim() };
    case 'promo':
      return { kind: 'promo' };
    default:
      return { kind: 'all' };
  }
}

/** The URL's filter state. Attribute keys come from the category head (the parent route resolved it). */
export function stateOf(route: ActivatedRouteSnapshot) {
  const head = route.data['category'] as CategoryHead | null | undefined;
  const params: Record<string, string[]> = {};
  for (const key of route.queryParamMap.keys) {
    params[key] = route.queryParamMap.getAll(key);
  }
  return parseListingUrl(
    params,
    (head?.attributes ?? []).map((a) => a.key),
  );
}

/**
 * A `stranitsa` that is not a plain positive integer (`abc`, `0`, `2.5`, `007`) or is `1` is rewritten to its
 * canonical form (dropped for page 1) with a redirect that replaces the URL.
 */
function normalisePage(route: ActivatedRouteSnapshot, url: string): RedirectCommand | null {
  const raw = route.queryParamMap.get('stranitsa');
  if (raw === null) {
    return null;
  }
  const page = parsePage(raw);
  if (page > 1 && String(page) === raw) {
    return null;
  }
  const tree = inject(Router).parseUrl(url);
  if (page > 1) {
    tree.queryParams = { ...tree.queryParams, stranitsa: String(page) };
  } else {
    const { stranitsa: _drop, ...rest } = tree.queryParams;
    tree.queryParams = rest;
  }
  return inject(HttpStatusService).redirect(301, tree);
}

/**
 * Loads the products for the URL. Runs again on every query-string change, so the page always renders a
 * consistent pool + state + response, and the first (server) render already has the data. `null` when the
 * category is missing (the page shows the 404 page) or the API failed.
 */
export const listingResolver: ResolveFn<ListingData | null | RedirectCommand> = (
  route,
  routerState,
) => {
  const pool = poolOf(route);
  if (pool.kind === 'category' && !route.data['category']) {
    return of(null);
  }
  const normalised = normalisePage(route, routerState.url);
  if (normalised) {
    return normalised;
  }
  const state = stateOf(route);
  return inject(CatalogApi)
    .listProducts(pool, state)
    .pipe(
      map((response): ListingData | null => ({ pool, state, response })),
      catchError(() => of(null)),
    );
};
