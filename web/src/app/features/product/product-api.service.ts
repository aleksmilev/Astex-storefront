import { Injectable, inject } from '@angular/core';
import { Observable, catchError, finalize, map, of, shareReplay, throwError } from 'rxjs';
import { ApiService, toApiError } from '../../core/api/api.service';
import { ProductDetail, ProductResult } from './product.model';

/** Typed access to `GET /api/products/{slug}`. */
@Injectable({ providedIn: 'root' })
export class ProductApi {
  private readonly api = inject(ApiService);
  private readonly inflight = new Map<string, Observable<ProductResult>>();

  /**
   * A 404 is a result (`renamed` with the new slug, or `missing`); other errors are rethrown. The route's data
   * resolver and its title resolver ask at the same moment: concurrent calls share one request.
   */
  getProduct(slug: string): Observable<ProductResult> {
    let request = this.inflight.get(slug);
    if (!request) {
      request = this.fetch(slug).pipe(
        finalize(() => this.inflight.delete(slug)),
        shareReplay({ bufferSize: 1, refCount: true }),
      );
      this.inflight.set(slug, request);
    }
    return request;
  }

  private fetch(slug: string): Observable<ProductResult> {
    return this.api.get<ProductDetail>(`/api/products/${encodeURIComponent(slug)}`).pipe(
      map((product): ProductResult => ({ kind: 'found', product })),
      catchError((err: unknown) => {
        const error = toApiError(err);
        if (error.status !== 404) {
          return throwError(() => error);
        }
        const redirect = (error.body as { redirect?: { slug?: string } } | undefined)?.redirect;
        return of<ProductResult>(
          redirect?.slug ? { kind: 'renamed', slug: redirect.slug } : { kind: 'missing' },
        );
      }),
    );
  }
}
