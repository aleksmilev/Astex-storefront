import { REQUEST } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import { SeoService } from './seo.service';

const canonicals = () => document.head.querySelectorAll('link[rel="canonical"]');

describe('SeoService', () => {
  afterEach(() => {
    canonicals().forEach((l) => l.remove());
    TestBed.inject(Meta).removeTag('name="robots"');
  });

  it('keeps exactly one canonical link and replaces it', () => {
    const seo = TestBed.inject(SeoService);
    seo.setCanonical('/katalog');
    seo.setCanonical('/katalog/laptopi?stranitsa=2');
    expect(canonicals()).toHaveLength(1);
    expect(canonicals()[0].getAttribute('href')).toBe(
      `${location.origin}/katalog/laptopi?stranitsa=2`,
    );
  });

  it('sets and removes robots without duplicates', () => {
    const seo = TestBed.inject(SeoService);
    const meta = TestBed.inject(Meta);
    seo.setRobots('noindex,follow');
    seo.setRobots('noindex,follow');
    expect(document.head.querySelectorAll('meta[name="robots"]')).toHaveLength(1);
    seo.setRobots(null);
    expect(meta.getTag('name="robots"')).toBeNull();
  });

  it('uses the request host and the forwarded protocol on the server', () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: REQUEST,
          useValue: new Request('http://astex.example/katalog', {
            headers: { 'x-forwarded-proto': 'https' },
          }),
        },
      ],
    });
    expect(TestBed.inject(SeoService).origin()).toBe('https://astex.example');
  });

  it('replaces Open Graph tags and removes them on null', () => {
    const seo = TestBed.inject(SeoService);
    const meta = TestBed.inject(Meta);
    seo.setOpenGraph({ type: 'product', title: 'A' });
    seo.setOpenGraph({ title: 'B', image: null });
    expect(document.head.querySelectorAll('meta[property="og:title"]')).toHaveLength(1);
    expect(meta.getTag('property="og:title"')!.content).toBe('B');
    expect(meta.getTag('property="og:type"')!.content).toBe('product');
    seo.clearOpenGraph(['type', 'title']);
    expect(meta.getTag('property="og:title"')).toBeNull();
    expect(meta.getTag('property="og:type"')).toBeNull();
  });

  it('keeps one JSON-LD script per key, escapes "<" and removes on null', () => {
    const seo = TestBed.inject(SeoService);
    const blocks = () => document.head.querySelectorAll('script[type="application/ld+json"]');
    seo.setJsonLd('product', { name: 'A </script><b>' });
    seo.setJsonLd('product', { name: 'B </script>' });
    seo.setJsonLd('other', { x: 1 });
    expect(blocks()).toHaveLength(2);
    const product = document.head.querySelector('script[data-ld="product"]')!;
    expect(product.textContent).not.toContain('<');
    expect(JSON.parse(product.textContent!).name).toBe('B </script>');
    seo.setJsonLd('product', null);
    seo.setJsonLd('other', null);
    expect(blocks()).toHaveLength(0);
  });

  it('removes the canonical link', () => {
    const seo = TestBed.inject(SeoService);
    seo.setCanonical('/x');
    seo.removeCanonical();
    expect(canonicals()).toHaveLength(0);
  });

  describe('set()', () => {
    const og = (n: string) =>
      document.head.querySelector(`meta[property="og:${n}"]`)?.getAttribute('content') ?? null;
    afterEach(() => {
      document.head
        .querySelectorAll('meta[property^="og:"], meta[name="description"]')
        .forEach((n) => n.remove());
    });

    it('writes description, canonical, robots and the Open Graph tags together', () => {
      const seo = TestBed.inject(SeoService);
      seo.set({
        title: 'Лаптопи',
        description: 'Описание',
        canonicalPath: '/katalog/laptopi',
        robots: 'noindex,follow',
        image: '/storage/x.webp',
      });
      expect(document.querySelector('meta[name="description"]')!.getAttribute('content')).toBe(
        'Описание',
      );
      expect(canonicals()[0].getAttribute('href')).toBe(`${location.origin}/katalog/laptopi`);
      expect(TestBed.inject(Meta).getTag('name="robots"')!.content).toBe('noindex,follow');
      expect(og('type')).toBe('website');
      expect(og('title')).toBe('Лаптопи');
      expect(og('description')).toBe('Описание');
      expect(og('url')).toBe(`${location.origin}/katalog/laptopi`);
      expect(og('image')).toBe(`${location.origin}/storage/x.webp`);
    });

    it('removes whatever the next call leaves out', () => {
      const seo = TestBed.inject(SeoService);
      seo.set({ description: 'A', canonicalPath: '/a', robots: 'noindex', image: '/i.webp' });
      seo.set({});
      expect(document.querySelector('meta[name="description"]')).toBeNull();
      expect(canonicals()).toHaveLength(0);
      expect(TestBed.inject(Meta).getTag('name="robots"')).toBeNull();
      expect(og('url')).toBeNull();
      expect(og('description')).toBeNull();
      expect(og('image')).toBeNull();
    });

    it('reports a touch once', () => {
      const seo = TestBed.inject(SeoService);
      seo.consumeTouched();
      seo.set({});
      expect(seo.consumeTouched()).toBe(true);
      expect(seo.consumeTouched()).toBe(false);
    });
  });

  describe('setImagePreload()', () => {
    const link = () => document.head.querySelector('link[rel="preload"][data-preload="lcp"]');
    afterEach(() => link()?.remove());

    it('creates one preload link, updates it and removes it', () => {
      const seo = TestBed.inject(SeoService);
      seo.setImagePreload('lcp', { href: '/a.webp', srcset: '/a.webp 480w', sizes: '50vw' });
      seo.setImagePreload('lcp', { href: '/b.webp' });
      expect(document.head.querySelectorAll('link[data-preload="lcp"]')).toHaveLength(1);
      expect(link()!.getAttribute('href')).toBe('/b.webp');
      expect(link()!.getAttribute('as')).toBe('image');
      expect(link()!.getAttribute('fetchpriority')).toBe('high');
      expect(link()!.hasAttribute('imagesrcset')).toBe(false);
      seo.setImagePreload('lcp', null);
      expect(link()).toBeNull();
    });
  });
});
