import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CardImage } from '../../../data/baskets.api';
import { VariantImageDirective, variantSize, variantSrcset } from './variant-image.directive';

const image = (over: Partial<CardImage> = {}): CardImage => ({
  alt: 'a',
  thumb: '/s/x-thumb.webp',
  card: '/s/x-card.webp',
  full: '/s/x-full.webp',
  width: 2000,
  height: 1000,
  ...over,
});

describe('variantSize', () => {
  it('scales the longest side down to the variant size and keeps the ratio', () => {
    expect(variantSize(image(), 'thumb')).toEqual({ width: 160, height: 80 });
    expect(variantSize(image(), 'card')).toEqual({ width: 480, height: 240 });
    expect(variantSize(image(), 'full')).toEqual({ width: 1200, height: 600 });
    expect(variantSize(image({ width: 800, height: 1600 }), 'card')).toEqual({
      width: 240,
      height: 480,
    });
  });

  it('never upscales a small original', () => {
    expect(variantSize(image({ width: 100, height: 60 }), 'full')).toEqual({
      width: 100,
      height: 60,
    });
    expect(variantSize(image({ width: 512, height: 512 }), 'full')).toEqual({
      width: 512,
      height: 512,
    });
  });

  it('is null when the original size is unknown', () => {
    expect(variantSize(image({ width: null, height: null }), 'card')).toBeNull();
  });
});

describe('variantSrcset', () => {
  it('lists the three variants with their real widths', () => {
    expect(variantSrcset(image())).toBe(
      '/s/x-thumb.webp 160w, /s/x-card.webp 480w, /s/x-full.webp 1200w',
    );
  });

  it('drops a variant that is as wide as the one before (small original)', () => {
    expect(variantSrcset(image({ width: 256, height: 256 }))).toBe(
      '/s/x-thumb.webp 160w, /s/x-card.webp 256w',
    );
  });

  it('is null without a known size', () => {
    expect(variantSrcset(image({ width: null }))).toBeNull();
  });
});

@Component({
  imports: [VariantImageDirective],
  template: `<img
    [astexVariant]="img()"
    [variant]="variant()"
    [priority]="priority()"
    sizes="50vw"
    alt=""
  />`,
})
class Host {
  readonly img = signal(image());
  readonly variant = signal<'card' | 'full'>('card');
  readonly priority = signal(false);
}

describe('VariantImageDirective', () => {
  function setup() {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    return { f, el: f.nativeElement.querySelector('img') as HTMLImageElement };
  }

  it('sets src, srcset, sizes and the size of the shown variant, lazily', () => {
    const { el } = setup();
    expect(el.getAttribute('src')).toBe('/s/x-card.webp');
    expect(el.getAttribute('srcset')).toContain('1200w');
    expect(el.getAttribute('sizes')).toBe('50vw');
    expect(el.getAttribute('width')).toBe('480');
    expect(el.getAttribute('height')).toBe('240');
    expect(el.getAttribute('loading')).toBe('lazy');
    expect(el.getAttribute('fetchpriority')).toBeNull();
  });

  it('a priority image is eager with high fetch priority, and the full variant can be the src', () => {
    const { f, el } = setup();
    f.componentInstance.priority.set(true);
    f.componentInstance.variant.set('full');
    f.detectChanges();
    expect(el.getAttribute('src')).toBe('/s/x-full.webp');
    expect(el.getAttribute('loading')).toBe('eager');
    expect(el.getAttribute('fetchpriority')).toBe('high');
    expect(el.getAttribute('width')).toBe('1200');
  });

  it('leaves out srcset and sizes when the size is unknown', () => {
    const { f, el } = setup();
    f.componentInstance.img.set(image({ width: null, height: null }));
    f.detectChanges();
    expect(el.getAttribute('srcset')).toBeNull();
    expect(el.getAttribute('sizes')).toBeNull();
    expect(el.getAttribute('width')).toBeNull();
  });
});
