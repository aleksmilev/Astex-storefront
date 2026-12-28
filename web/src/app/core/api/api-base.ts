import { InjectionToken } from '@angular/core';

/**
 * Origin prepended to `/api/...` and `/sanctum/...` requests.
 * Empty in the browser (same origin, cookie auth). On the server it is the internal Laravel URL
 * (`API_INTERNAL_URL`), provided in `app.config.server.ts`.
 */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => '',
});
