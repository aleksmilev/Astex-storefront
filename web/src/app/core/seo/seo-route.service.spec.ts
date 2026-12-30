import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { TitleStrategy, provideRouter } from '@angular/router';
import { AstexTitleStrategy } from '../title/astex-title-strategy';
import { RouterTestingHarness } from '@angular/router/testing';
import { SeoRouteService } from './seo-route.service';
import { SeoService } from './seo.service';

@Component({ selector: 'plain-page', template: '' })
class PlainPage {}

@Component({ selector: 'smart-page', template: '' })
class SmartPage {
  constructor(seo: SeoService) {
    seo.set({ description: 'Мое', canonicalPath: '/smart', title: 'Умна' });
  }
}

const meta = (selector: string) =>
  document.head.querySelector(selector)?.getAttribute('content') ?? null;
const canonical = () => document.head.querySelector('link[rel="canonical"]')?.getAttribute('href');

describe('SeoRouteService', () => {
  async function harness() {
    TestBed.configureTestingModule({
      providers: [
        { provide: TitleStrategy, useExisting: AstexTitleStrategy },
        provideRouter([
          {
            path: 'kolichka',
            title: 'Количка',
            component: PlainPage,
            data: { robots: 'noindex,nofollow' },
          },
          { path: 'za-nas', title: 'За нас', component: PlainPage },
          { path: 'smart', title: 'Умна', component: SmartPage },
          {
            path: 'nowhere',
            component: PlainPage,
            data: { robots: 'noindex,follow', canonical: false },
          },
        ]),
      ],
    });
    TestBed.inject(SeoRouteService);
    return RouterTestingHarness.create();
  }

  afterEach(() => {
    document.head
      .querySelectorAll(
        'link[rel="canonical"], meta[name="robots"], meta[property^="og:"], meta[name="description"]',
      )
      .forEach((n) => n.remove());
  });

  it('gives a personal route robots from the route data, the path as canonical and og tags', async () => {
    const h = await harness();
    await h.navigateByUrl('/kolichka?x=1');
    expect(TestBed.inject(Meta).getTag('name="robots"')!.content).toBe('noindex,nofollow');
    expect(canonical()).toBe(`${location.origin}/kolichka`);
    expect(meta('meta[property="og:type"]')).toBe('website');
    expect(meta('meta[property="og:title"]')).toBe(TestBed.inject(Title).getTitle());
    expect(meta('meta[property="og:url"]')).toBe(`${location.origin}/kolichka`);
  });

  it('drops robots again on the next page, and keeps a page-set state', async () => {
    const h = await harness();
    await h.navigateByUrl('/kolichka');
    await h.navigateByUrl('/za-nas');
    expect(TestBed.inject(Meta).getTag('name="robots"')).toBeNull();
    await h.navigateByUrl('/smart');
    expect(canonical()).toBe(`${location.origin}/smart`);
    expect(meta('meta[name="description"]')).toBe('Мое');
    expect(meta('meta[property="og:title"]')).toBe('Умна');
  });

  it('follows the route title in og:title when the page chose none', async () => {
    const h = await harness();
    await h.navigateByUrl('/za-nas');
    expect(meta('meta[property="og:title"]')).toBe(TestBed.inject(Title).getTitle());
  });

  it('can leave the canonical out (404)', async () => {
    const h = await harness();
    await h.navigateByUrl('/za-nas');
    await h.navigateByUrl('/nowhere');
    expect(canonical()).toBeUndefined();
    expect(TestBed.inject(Meta).getTag('name="robots"')!.content).toBe('noindex,follow');
  });

  it('leaves the page tags alone on a fragment-only navigation', async () => {
    const h = await harness();
    await h.navigateByUrl('/smart');
    await h.navigateByUrl('/smart#spec');
    expect(canonical()).toBe(`${location.origin}/smart`);
    expect(meta('meta[name="description"]')).toBe('Мое');
  });
});
