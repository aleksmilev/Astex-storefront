import { Injectable, inject } from '@angular/core';
import { ActivatedRouteSnapshot, NavigationEnd, NavigationStart, Router } from '@angular/router';
import { SeoService } from './seo.service';

/** `Route.data` keys the SEO rules read. */
export interface SeoRouteData {
  /** Robots value for the route (`noindex,nofollow` for personal pages). */
  robots?: string;
  /** Fixed meta description for routes whose page does not compute one. */
  description?: string;
  /** `false`: no canonical link (404). */
  canonical?: false;
}

const withoutFragment = (url: string): string => url.split('#')[0];

/**
 * Gives every route its SEO baseline (segment 16 rule 1). A page that knows more (a product, a listing) calls
 * `SeoService.set()` itself; for the others — personal pages, auth pages, static routes — this fills in
 * canonical, robots and Open Graph from the route when the navigation ends.
 */
@Injectable({ providedIn: 'root' })
export class SeoRouteService {
  private readonly router = inject(Router);
  private readonly seo = inject(SeoService);
  private lastUrl: string | null = null;

  constructor() {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        // Fragment-only moves keep the page (and its tags); anything else starts from a clean slate.
        if (withoutFragment(event.url) !== this.lastUrl) {
          this.seo.consumeTouched();
        }
      } else if (event instanceof NavigationEnd) {
        this.apply(withoutFragment(event.urlAfterRedirects));
      }
    });
  }

  private apply(url: string): void {
    if (url === this.lastUrl) {
      return;
    }
    this.lastUrl = url;
    if (!this.seo.consumeTouched()) {
      const data = this.routeData();
      this.seo.set({
        description: data.description ?? null,
        canonicalPath: data.canonical === false ? null : url.split('?')[0],
        robots: data.robots ?? null,
      });
      this.seo.consumeTouched();
    }
  }

  private routeData(): SeoRouteData {
    let route: ActivatedRouteSnapshot = this.router.routerState.snapshot.root;
    while (route.firstChild) {
      route = route.firstChild;
    }
    return route.data as SeoRouteData;
  }
}
