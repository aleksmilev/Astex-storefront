import { DOCUMENT } from '@angular/common';
import { Injectable, REQUEST, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';

/**
 * Meta tags a page sets after its data has loaded. Every call replaces the previous value, so client-side
 * navigation never leaves duplicates behind.
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly meta = inject(Meta);
  private readonly doc = inject(DOCUMENT);
  private readonly request = inject(REQUEST, { optional: true });

  setDescription(text: string): void {
    this.meta.updateTag({ name: 'description', content: text });
  }

  /** `<link rel="canonical">` for a site-relative URL (`/katalog/laptopi?stranitsa=2`). */
  setCanonical(pathAndQuery: string): void {
    let link = this.doc.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.doc.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.doc.head.appendChild(link);
    }
    link.setAttribute('href', this.origin() + pathAndQuery);
  }

  /** `noindex,follow` and the like; `null` removes the tag (indexable is the default). */
  setRobots(value: string | null): void {
    if (value) {
      this.meta.updateTag({ name: 'robots', content: value });
    } else {
      this.meta.removeTag('name="robots"');
    }
  }

  /**
   * The public origin. On the server it comes from the request (nginx forwards Host and X-Forwarded-Proto),
   * in the browser from the location.
   */
  origin(): string {
    if (this.request) {
      const url = new URL(this.request.url);
      const proto = this.request.headers.get('x-forwarded-proto')?.split(',')[0].trim();
      return `${proto ? `${proto}:` : url.protocol}//${url.host}`;
    }
    return this.doc.location?.origin ?? '';
  }
}
