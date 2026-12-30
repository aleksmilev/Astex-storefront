import { Injectable, inject, signal } from '@angular/core';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

/**
 * The CMS page key of the active route: `home` on `/` (route data `cmsPage`), `info.<key>` on an info page
 * (from its resolved page, e.g. `info.contact` on /info/kontakti), `null` elsewhere. The visual editor shows
 * the pencil of a registry group only on the page its `page` field names (shared groups have `page: null`).
 */
export function pageKeyOf(root: ActivatedRouteSnapshot): string | null {
  let key: string | null = null;
  for (let route: ActivatedRouteSnapshot | null = root; route; route = route.firstChild) {
    const cmsPage = route.data['cmsPage'];
    if (typeof cmsPage === 'string') {
      key = cmsPage;
    }
    const infoKey = (route.data['info'] as { page?: { key?: string } | null } | undefined)?.page
      ?.key;
    if (typeof infoKey === 'string') {
      key = `info.${infoKey}`;
    }
  }
  return key;
}

@Injectable({ providedIn: 'root' })
export class PageKeyService {
  private readonly router = inject(Router);
  private readonly state = signal<string | null>(pageKeyOf(this.router.routerState.snapshot.root));

  readonly current = this.state.asReadonly();

  constructor() {
    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => this.state.set(pageKeyOf(this.router.routerState.snapshot.root)));
  }
}
