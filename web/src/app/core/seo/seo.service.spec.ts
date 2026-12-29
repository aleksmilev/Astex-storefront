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
});
