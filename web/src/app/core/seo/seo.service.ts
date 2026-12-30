import { DOCUMENT } from '@angular/common';
import { Injectable, REQUEST, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ContentStore } from '../../data/content.store';

/** Everything a page says about itself to crawlers (segment 16 rules 1–4). Omitted or `null` means "nothing". */
export interface SeoOptions {
  /** `og:title`; defaults to the document title. */
  title?: string;
  description?: string | null;
  /** Site-relative canonical (`/katalog/laptopi?stranitsa=2`); `null` = no canonical (search, 404). */
  canonicalPath?: string | null;
  /** `noindex,follow` and the like; `null` = indexable. */
  robots?: string | null;
  /** Absolute or site-relative; defaults to the home hero image. */
  image?: string | null;
  type?: 'website' | 'product';
}

/**
 * Meta tags a page sets after its data has loaded. Every call replaces the previous value, so client-side
 * navigation never leaves duplicates behind.
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly meta = inject(Meta);
  private readonly doc = inject(DOCUMENT);
  private readonly request = inject(REQUEST, { optional: true });
  private readonly title = inject(Title);
  private readonly content = inject(ContentStore);

  private touched = false;
  private explicitTitle = false;

  /**
   * Sets the whole page state in one call: description, canonical, robots, Open Graph (`og:type|title|description|
   * url|image`). Anything not given is removed, so nothing of the previous page survives. `og:site_name`,
   * `og:locale` and `twitter:card` are static in `index.html`.
   */
  set(options: SeoOptions): void {
    this.touched = true;
    this.explicitTitle = options.title !== undefined;
    const canonical = options.canonicalPath ?? null;
    this.setDescription(options.description ?? null);
    if (canonical) {
      this.setCanonical(canonical);
    } else {
      this.removeCanonical();
    }
    this.setRobots(options.robots ?? null);
    const image = options.image ?? this.content.image('home.hero')()?.url ?? null;
    this.setOpenGraph({
      type: options.type ?? 'website',
      title: options.title ?? this.title.getTitle(),
      description: options.description ?? null,
      url: canonical ? this.origin() + canonical : null,
      image: image ? new URL(image, this.origin() || undefined).href : null,
    });
  }

  /** Whether a page called `set()` since the last call here; reading resets it (used by `SeoRouteService`). */
  consumeTouched(): boolean {
    const was = this.touched;
    this.touched = false;
    return was;
  }

  /** The route title is applied after the page is created: bring `og:title` in line unless the page chose one. */
  syncOgTitle(): void {
    if (!this.explicitTitle) {
      this.setOpenGraph({ title: this.title.getTitle() });
    }
  }

  setDescription(text: string | null): void {
    if (text) {
      this.meta.updateTag({ name: 'description', content: text });
    } else {
      this.meta.removeTag('name="description"');
    }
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

  /**
   * `<link rel="preload" as="image">` for the page's LCP image, one per `key` (`null` removes it). Rendered in SSR,
   * so the browser starts the download from the HTML head. Give `srcset`/`sizes` for a responsive image.
   */
  setImagePreload(
    key: string,
    spec: { href: string; srcset?: string | null; sizes?: string | null } | null,
  ): void {
    const selector = `link[rel="preload"][data-preload="${key}"]`;
    let link = this.doc.head.querySelector<HTMLLinkElement>(selector);
    if (spec === null) {
      link?.remove();
      return;
    }
    if (!link) {
      link = this.doc.createElement('link');
      link.setAttribute('rel', 'preload');
      link.setAttribute('as', 'image');
      link.setAttribute('data-preload', key);
      this.doc.head.appendChild(link);
    }
    link.setAttribute('href', spec.href);
    link.setAttribute('fetchpriority', 'high');
    for (const [attr, value] of [
      ['imagesrcset', spec.srcset],
      ['imagesizes', spec.srcset ? spec.sizes : null],
    ] as const) {
      if (value) {
        link.setAttribute(attr, value);
      } else {
        link.removeAttribute(attr);
      }
    }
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
