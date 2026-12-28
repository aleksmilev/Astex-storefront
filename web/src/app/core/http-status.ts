import { RESPONSE_INIT, inject } from '@angular/core';

/**
 * Sets the HTTP status of the SSR response (e.g. 404 for unknown pages). No-op in the browser.
 * Call in an injection context, e.g. a page component constructor.
 */
export const ResponseStatus = {
  set(code: number): void {
    const init = inject(RESPONSE_INIT, { optional: true });
    if (init) {
      init.status = code;
    }
  },
};
