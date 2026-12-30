import { Injectable, inject } from '@angular/core';
import { Observable, catchError, finalize, map, of, shareReplay, throwError } from 'rxjs';
import { ApiService, toApiError } from '../../core/api/api.service';
import { InfoNavGroup, InfoPageData } from './info.model';

/**
 * Reads the info pages. The route resolver and the title resolver ask for the same page at the same moment;
 * concurrent calls share one request (nothing is kept afterwards, so CMS edits show on the next visit).
 */
@Injectable({ providedIn: 'root' })
export class InfoApi {
  private readonly api = inject(ApiService);
  private readonly inflight = new Map<string, Observable<InfoPageData | null>>();
  /** Set by the visual editor after a save: later reads skip the browser's 60-second HTTP cache. */
  private stamp = 0;

  /** The next reads bypass the browser cache (the API answers with `max-age=60`). */
  bustCache(): void {
    this.stamp = Date.now();
  }

  private params(): Record<string, number> | undefined {
    return this.stamp ? { _: this.stamp } : undefined;
  }

  /** `null` when the slug does not exist (HTTP 404); other errors are rethrown. */
  page(slug: string): Observable<InfoPageData | null> {
    let request = this.inflight.get(slug);
    if (!request) {
      request = this.api
        .get<InfoPageData>(`/api/info-pages/${encodeURIComponent(slug)}`, this.params())
        .pipe(
          map((page): InfoPageData | null => page),
          catchError((err: unknown) => {
            const error = toApiError(err);
            return error.status === 404 ? of(null) : throwError(() => error);
          }),
          finalize(() => this.inflight.delete(slug)),
          shareReplay({ bufferSize: 1, refCount: true }),
        );
      this.inflight.set(slug, request);
    }
    return request;
  }

  /** The grouped navigation; an empty list when it cannot be loaded. */
  nav(): Observable<InfoNavGroup[]> {
    return this.api.get<{ groups: InfoNavGroup[] }>('/api/info-pages', this.params()).pipe(
      map((res) => res.groups),
      catchError(() => of<InfoNavGroup[]>([])),
    );
  }
}
