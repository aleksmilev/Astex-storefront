import { Injectable, inject } from '@angular/core';
import { Observable, catchError, finalize, map, of, shareReplay, throwError } from 'rxjs';
import { ApiService, QueryParams, toApiError } from '../../core/api/api.service';
import { Card } from '../../data/baskets.api';
import {
  CategoryHead,
  CategoryResult,
  Facet,
  FacetValue,
  ListingMeta,
  ListingResponse,
  ListingState,
  Pool,
} from './catalog.model';
import { toApiParams } from './listing-query';

/** `GET /api/products` as the API sends it: facet keys are `availability`, `price`, `brand`, `attr.<key>`. */
interface ApiFacet {
  key: string;
  label: string;
  values: { value: string; label: string; count: number; active?: boolean }[];
}

interface ApiListing {
  data: Card[];
  facets: ApiFacet[];
  meta: ListingMeta & Record<string, unknown>;
}

type ApiCategory = { kind: 'page'; path: string } | ({ kind: 'listing' } & CategoryHead);

const kindOf = (key: string): Facet['kind'] =>
  key === 'availability' || key === 'price' || key === 'brand' ? key : 'attribute';

/** The API only returns values that occur in the unfiltered pool, so every value is `in_pool`. */
export function toFacets(facets: ApiFacet[]): Facet[] {
  return facets.map((f) => ({
    key: f.key,
    label: f.label,
    kind: kindOf(f.key),
    values: f.values.map((v): FacetValue => ({
      value: v.value,
      label: v.label,
      count: v.count,
      in_pool: true,
    })),
  }));
}

/** Typed access to the listing and category endpoints; API field names stop here. */
@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly api = inject(ApiService);
  private readonly inflight = new Map<string, Observable<CategoryResult>>();

  listProducts(pool: Pool, state: ListingState): Observable<ListingResponse> {
    return this.api.get<ApiListing>('/api/products', toApiParams(pool, state)).pipe(
      map((res) => ({
        data: res.data,
        facets: toFacets(res.facets),
        meta: {
          total: res.meta.total,
          pool_total: res.meta.pool_total,
          page: res.meta.page,
          per_page: res.meta.per_page,
          last_page: res.meta.last_page,
          query: res.meta.query,
        },
      })),
    );
  }

  /** "Разгледайте още": up to 4 in-stock visible cards, in catalog order, without the excluded product ids. */
  recommended(exclude: readonly number[] = []): Observable<Card[]> {
    const params: QueryParams = exclude.length ? { 'exclude[]': exclude.map(String) } : {};
    return this.api
      .get<{ data: Card[] }>('/api/products/recommended', params)
      .pipe(map((r) => r.data));
  }

  /**
   * A 404 is a result (`renamed` with the new slug, or `missing`); other errors are rethrown. The route's data
   * resolver and its title resolver ask at the same moment: concurrent calls share one request.
   */
  getCategory(slug: string): Observable<CategoryResult> {
    let request = this.inflight.get(slug);
    if (!request) {
      request = this.fetchCategory(slug).pipe(
        finalize(() => this.inflight.delete(slug)),
        shareReplay({ bufferSize: 1, refCount: true }),
      );
      this.inflight.set(slug, request);
    }
    return request;
  }

  private fetchCategory(slug: string): Observable<CategoryResult> {
    return this.api.get<ApiCategory>(`/api/categories/${encodeURIComponent(slug)}`).pipe(
      map((res): CategoryResult => {
        if (res.kind === 'page') {
          return { kind: 'page', path: res.path };
        }
        const { kind: _kind, ...head } = res;
        return { kind: 'listing', head };
      }),
      catchError((err: unknown) => {
        const error = toApiError(err);
        if (error.status !== 404) {
          return throwError(() => error);
        }
        const redirect = (error.body as { redirect?: { slug?: string } } | undefined)?.redirect;
        return of<CategoryResult>(
          redirect?.slug ? { kind: 'renamed', slug: redirect.slug } : { kind: 'missing' },
        );
      }),
    );
  }
}
