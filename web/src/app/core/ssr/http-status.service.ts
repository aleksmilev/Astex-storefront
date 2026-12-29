import { RESPONSE_INIT, inject, Injectable } from '@angular/core';
import { RedirectCommand, Router, UrlTree } from '@angular/router';

/**
 * HTTP status and redirects for server-rendered pages.
 *
 * - `set(status)` changes the SSR response status (no-op in the browser).
 * - `redirect(status, target)` returns a router `RedirectCommand` for a guard or resolver. Angular SSR turns a
 *   router redirect into a redirect response and uses the status of `RESPONSE_INIT` (302 when none is set), so
 *   a 301 only needs the status to be set first. In the browser it is an ordinary replace-navigation.
 */
@Injectable({ providedIn: 'root' })
export class HttpStatusService {
  private readonly init = inject(RESPONSE_INIT, { optional: true });
  private readonly router = inject(Router);

  set(status: number): void {
    if (this.init) {
      this.init.status = status;
    }
  }

  redirect(status: 301 | 302, target: string | UrlTree): RedirectCommand {
    this.set(status);
    const tree = typeof target === 'string' ? this.router.parseUrl(target) : target;
    return new RedirectCommand(tree, { replaceUrl: true });
  }
}
