import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { filter, map, take } from 'rxjs';
import { SessionStore } from '../../data/session.store';
import { isBrowser } from '../platform';

/** Resolves once the session has answered (`/api/me`), then maps the signed-in state to the guard result. */
function whenReady(decide: (signedIn: boolean) => true | UrlTree) {
  const session = inject(SessionStore);
  return toObservable(session.ready).pipe(
    filter(Boolean),
    take(1),
    map(() => decide(session.signedIn())),
  );
}

/**
 * Pages for signed-in customers. A guest goes to `/vhod?next=<path+query>`.
 * These routes are client-rendered; on the server the guard lets everything through (nothing is rendered).
 */
export const authGuard: CanActivateFn = (_route, state) => {
  if (!isBrowser()) {
    return true;
  }
  const router = inject(Router);
  return whenReady((signedIn) =>
    signedIn ? true : router.createUrlTree(['/vhod'], { queryParams: { next: state.url } }),
  );
};

/** Login, register and forgot-password pages: a signed-in customer goes to `/profil` instead. */
export const guestOnlyGuard: CanActivateFn = () => {
  if (!isBrowser()) {
    return true;
  }
  const router = inject(Router);
  return whenReady((signedIn) => (signedIn ? router.createUrlTree(['/profil']) : true));
};
