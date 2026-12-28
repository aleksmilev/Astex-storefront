import { HttpInterceptorFn } from '@angular/common/http';
import { REQUEST, inject } from '@angular/core';
import { API_BASE_URL } from './api-base';

const isApiPath = (url: string) => url.startsWith('/api/') || url.startsWith('/sanctum/');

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
  if (!base || !isApiPath(req.url)) {
    return next(req);
  }

  let headers = req.headers;
  if (forwardsCookie(req.method, req.url)) {
    const cookie = inject(REQUEST, { optional: true })?.headers.get('cookie');
    if (cookie) {
      headers = headers.set('Cookie', cookie);
    }
  }

  return next(req.clone({ url: base + req.url, headers }));
};
