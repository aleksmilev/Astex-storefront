import { HttpInterceptorFn } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { REQUEST, inject } from '@angular/core';
import { API_BASE_URL } from './api-base';

const isApiPath = (url: string) => url.startsWith('/api/') || url.startsWith('/sanctum/');

/**
 * The `/api/...` or `/sanctum/...` path (with query) a request URL points at, or null for anything else.
 * Angular SSR turns relative URLs into absolute ones on the page's own origin before the backend sees them
 * (e.g. `https://astex.example/api/menu`), so same-origin absolute API URLs count too.
 */
function apiPathOf(url: string, origin: string | undefined): string | null {
  if (isApiPath(url)) {
    return url;
  }
  try {
    const absolute = new URL(url);
    if (origin && absolute.origin === origin && isApiPath(absolute.pathname)) {
      return absolute.pathname + absolute.search;
    }
  } catch {
    // Not an absolute URL.
  }
  return null;
}

/**
 * The only requests that may carry the visitor's cookies during SSR: the editor/admin check and
 * content, so an admin sees the editor markup rendered. SSR stays ANONYMOUS for everything else
 * (catalog data must be identical for every visitor, or it could not be cached).
 */
const forwardsCookie = (method: string, url: string) =>
  method === 'GET' && (url.startsWith('/api/content') || url === '/api/editor/session');

/**
 * Registered on the server only, as part of the HttpBackend in app.config.server.ts (not via withInterceptors),
 * so that it runs after the transfer cache. Needs an injection context.
 */
export const apiBaseInterceptor: HttpInterceptorFn = (req, next) => {
  const base = inject(API_BASE_URL).replace(/\/+$/, '');
  const path = base ? apiPathOf(req.url, inject(DOCUMENT).location?.origin) : null;
  if (!base || path === null) {
    return next(req);
  }

  let headers = req.headers;
  if (forwardsCookie(req.method, path)) {
    const cookie = inject(REQUEST, { optional: true })?.headers.get('cookie');
    if (cookie) {
      headers = headers.set('Cookie', cookie);
    }
  }

  return next(req.clone({ url: base + path, headers }));
};
