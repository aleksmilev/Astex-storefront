import { Injectable, effect, inject } from '@angular/core';
import { ActivatedRouteSnapshot, NavigationEnd, NavigationStart, Router } from '@angular/router';
import { ContentStore } from '../../data/content.store';
import { organizationLd } from './json-ld';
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
  private readonly content = inject(ContentStore);
  private lastUrl: string | null = null;

  constructor() {
    // Organization on every page (rule 5), from the company data in the content store.
    const company = this.content.text('shared.company');
    const phone = this.content.text('shared.phone');
    const email = this.content.text('shared.email');
    const address = this.content.text('shared.address');
    const eik = this.content.text('shared.eik');
    effect(() => {
      const name = company();
      this.seo.setJsonLd(
        'organization',
        name
          ? organizationLd(
              { company: name, phone: phone(), email: email(), address: address(), eik: eik() },
              this.seo.origin(),
            )
          : null,
      );
    });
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
