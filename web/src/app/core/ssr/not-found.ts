import { RESPONSE_INIT, inject } from '@angular/core';

/**
 * Marks the SSR response as 404 (no-op in the browser). Call it in an injection context, e.g. the constructor of
 * a page that reports "not found". The page also renders `NotFoundComponent`.
 */
export function setNotFoundStatus(): void {
  const init = inject(RESPONSE_INIT, { optional: true });
  if (init) {
    init.status = 404;
  }
}
