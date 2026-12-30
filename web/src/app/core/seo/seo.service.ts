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

  /** Removes the canonical link (pages that must not declare one, e.g. a missing product). */
  removeCanonical(): void {
    this.doc.head.querySelector('link[rel="canonical"]')?.remove();
  }

  /** Open Graph tags (`og:type`, `og:title`, ...). A `null` value removes that tag. */
  setOpenGraph(tags: Record<string, string | null>): void {
    for (const [name, value] of Object.entries(tags)) {
      const property = `og:${name}`;
      if (value === null) {
        this.meta.removeTag(`property="${property}"`);
      } else {
        this.meta.updateTag({ property, content: value });
      }
    }
  }

  /** Removes the Open Graph tags with these names (`['type', 'title']`). */
  clearOpenGraph(names: readonly string[]): void {
    this.setOpenGraph(Object.fromEntries(names.map((n) => [n, null])));
  }

  /**
   * A JSON-LD block, one per `key` (a repeated call replaces it; `null` removes it). `<` is escaped so the
   * data can never close the script element.
   */
  setJsonLd(key: string, data: unknown): void {
    const selector = `script[type="application/ld+json"][data-ld="${key}"]`;
    let script = this.doc.head.querySelector<HTMLScriptElement>(selector);
    if (data === null) {
      script?.remove();
      return;
    }
    if (!script) {
      script = this.doc.createElement('script');
      script.setAttribute('type', 'application/ld+json');
      script.setAttribute('data-ld', key);
      this.doc.head.appendChild(script);
    }
    script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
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
