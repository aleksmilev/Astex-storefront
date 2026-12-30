import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, defer, of, shareReplay, switchMap, throwError } from 'rxjs';
import { isBrowser } from '../platform';
import { isPersonal } from './personal';

export type QueryParams = Record<
  string,
  string | number | boolean | readonly (string | number | boolean)[]
>;

/** Extra request headers, e.g. `Idempotency-Key` on checkout. */
export interface RequestOptions {
  headers?: Record<string, string>;
}

/** Normalized API error. `errors` is Laravel's 422 field map with Bulgarian messages. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly errors?: Record<string, string[]>,
    /** The parsed JSON error body, for hints such as `{redirect: {slug}}`. */
    readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const NETWORK_ERROR = 'Няма връзка със сървъра. Опитайте отново.';
const GENERIC_ERROR = 'Възникна грешка. Опитайте отново.';

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) {
    return err;
  }
  if (err instanceof HttpErrorResponse) {
    const body = err.error as { message?: string; errors?: Record<string, string[]> } | null;
    const message = err.status === 0 ? NETWORK_ERROR : (body?.message ?? GENERIC_ERROR);
    return new ApiError(err.status, message, body?.errors, err.error);
  }
  return new ApiError(0, GENERIC_ERROR);
}

/**
 * Thin typed wrapper over HttpClient for `/api/...`.
 * - Mutating calls first make sure the Sanctum CSRF cookie exists (once per page load) and retry once after a 419.
 * - Errors are mapped to `ApiError`.
 * - Personal endpoints refuse to run on the server (SSR is anonymous).
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly browser = isBrowser();
  private csrf$: Observable<void> | null = null;

  get<T>(path: string, params?: QueryParams): Observable<T> {
    return this.request<T>('GET', path, undefined, params);
  }

  post<T>(path: string, body?: unknown, options?: RequestOptions): Observable<T> {
    return this.request<T>('POST', path, body, undefined, options);
  }

  put<T>(path: string, body?: unknown): Observable<T> {
    return this.request<T>('PUT', path, body);
  }

  patch<T>(path: string, body?: unknown): Observable<T> {
    return this.request<T>('PATCH', path, body);
  }

  delete<T>(path: string): Observable<T> {
    return this.request<T>('DELETE', path);
  }

  /** `GET /sanctum/csrf-cookie`, once per page load (cached until a 419 resets it). */
  ensureCsrf(): Observable<void> {
    if (!this.browser) {
      return of(undefined);
    }
    this.csrf$ ??= this.http.get('/sanctum/csrf-cookie', { responseType: 'text' }).pipe(
      switchMap(() => of(undefined)),
      catchError((err) => {
        this.csrf$ = null;
        return throwError(() => err);
      }),
      shareReplay(1),
    );
    return this.csrf$;
  }

  private request<T>(
    method: string,
    path: string,
    body?: unknown,
    params?: QueryParams,
    options?: RequestOptions,
  ): Observable<T> {
    if (!this.browser && isPersonal(path)) {
      return throwError(
        () => new Error(`Personal endpoint ${path} must not be called during SSR.`),
      );
    }

    const mutating = method !== 'GET';
    const send = () =>
      this.http.request<T>(method, path, {
        body,
        headers: options?.headers,
        params: params
          ? new HttpParams({ fromObject: params as Record<string, string | string[]> })
          : undefined,
      });

    const attempt = (): Observable<T> =>
      mutating ? this.ensureCsrf().pipe(switchMap(send)) : send();

    return defer(attempt).pipe(
      catchError((err: unknown) => {
        if (mutating && err instanceof HttpErrorResponse && err.status === 419) {
          this.csrf$ = null;
          return defer(attempt).pipe(catchError((e) => throwError(() => toApiError(e))));
        }
        return throwError(() => toApiError(err));
      }),
    );
  }
}
