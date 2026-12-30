import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { HttpStatusService } from '../../core/ssr/http-status.service';
import { NOT_FOUND_TITLE, resolveProductOutcome } from './product-outcome';
import { productPageTitle as titleOf } from './product-seo';
import { ProductApi } from './product-api.service';
import { ProductDetail } from './product.model';

/**
 * Loads the product before the page renders. A renamed product redirects (301); an unknown, archived or
 * unreachable one resolves to `null` and the page renders the not-found panel with status 404.
 */
export const productResolver: ResolveFn<ProductDetail | null | RedirectCommand> = (route) => {
  const status = inject(HttpStatusService);
  return inject(ProductApi)
    .getProduct(route.paramMap.get('slug') ?? '')
    .pipe(
      map((result) => {
        const outcome = resolveProductOutcome(result);
        switch (outcome.kind) {
          case 'render':
            return outcome.product;
          case 'redirect':
            return status.redirect(301, outcome.url);
          case 'notFound':
            status.set(404);
            return null;
        }
      }),
      // An API failure must not look like a redirect to crawlers: show the not-found panel (404).
      catchError(() => {
        status.set(404);
        return of(null);
      }),
    );
};

/** The page title ("Astex – …" is added by the title strategy). */
export const productTitle: ResolveFn<string> = (route) =>
  inject(ProductApi)
    .getProduct(route.paramMap.get('slug') ?? '')
    .pipe(
      map((result) => (result.kind === 'found' ? titleOf(result.product) : NOT_FOUND_TITLE)),
      catchError(() => of(NOT_FOUND_TITLE)),
    );
