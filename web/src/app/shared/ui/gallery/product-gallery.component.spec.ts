import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CardImage } from '../../../data/baskets.api';
import { ProductGalleryComponent } from './product-gallery.component';

const img = (n: number, alt = `Снимка ${n}`): CardImage => ({
  alt,
  thumb: `/t${n}.webp`,
  card: `/c${n}.webp`,
  full: `/f${n}.webp`,
  width: 512,
  height: 512,
});

@Component({
  imports: [ProductGalleryComponent],
  template: `<astex-product-gallery
    [images]="images"
    productName="Лаптоп"
    [promo]="promo"
    [badge]="badge"
  />`,
})
class HostComponent {
  images: CardImage[] = [];
  promo = false;
  badge: string | null = null;
}

function setup(images: CardImage[], promo = false, badge: string | null = null) {
  const fixture = TestBed.createComponent(HostComponent);
  Object.assign(fixture.componentInstance, { images, promo, badge });
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    el,
    main: () => el.querySelector('.frame img') as HTMLImageElement | null,
    thumbs: () => [...el.querySelectorAll<HTMLButtonElement>('.thumbs button')],
  };
}

describe('ProductGalleryComponent', () => {
  it('shows no thumbnails for a single image and loads it eagerly with high priority', () => {
    const { main, thumbs } = setup([img(1)]);
    expect(thumbs()).toHaveLength(0);
    expect(main()!.getAttribute('src')).toBe('/f1.webp');
    expect(main()!.getAttribute('loading')).toBe('eager');
    expect(main()!.getAttribute('fetchpriority')).toBe('high');
    expect(main()!.getAttribute('width')).toBe('512');
  });

  it('falls back to the product name as alt text', () => {
    const { main } = setup([img(1, '')]);
    expect(main()!.getAttribute('alt')).toBe('Лаптоп');
  });

  it('selects an image by click and marks it pressed', () => {
    const { fixture, main, thumbs } = setup([img(1), img(2), img(3)]);
    expect(thumbs().map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
    thumbs()[2].click();
    fixture.detectChanges();
    expect(main()!.getAttribute('src')).toBe('/f3.webp');
    expect(thumbs().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true']);
  });

  it('labels thumbnails with the alt text or "Изображение n"', () => {
    const { thumbs } = setup([img(1, 'Отпред'), img(2, '')]);
    expect(thumbs().map((b) => b.getAttribute('aria-label'))).toEqual(['Отпред', 'Изображение 2']);
  });

  it('moves selection and focus with the arrow keys and uses a roving tabindex', () => {
    const { fixture, main, thumbs } = setup([img(1), img(2), img(3)]);
    expect(thumbs().map((b) => b.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
    thumbs()[0].focus();
    thumbs()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    fixture.detectChanges();
    expect(main()!.getAttribute('src')).toBe('/f2.webp');
    expect(document.activeElement).toBe(thumbs()[1]);
    expect(thumbs().map((b) => b.getAttribute('tabindex'))).toEqual(['-1', '0', '-1']);
    thumbs()[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    thumbs()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    fixture.detectChanges();
    expect(main()!.getAttribute('src')).toBe('/f3.webp');
  });

  it('starts again at the first image when the images change', () => {
    const { fixture, main, thumbs } = setup([img(1), img(2)]);
    thumbs()[1].click();
    fixture.componentInstance.images = [img(7), img(8)];
    fixture.detectChanges();
    expect(main()!.getAttribute('src')).toBe('/f7.webp');
  });

  it('shows the placeholder without images', () => {
    const { el, main } = setup([]);
    expect(main()).toBeNull();
    expect(el.querySelector('.placeholder')!.textContent).toBe('Няма снимка');
  });

  it('shows the promotion tag only for a promotion', () => {
    expect(setup([img(1)]).el.querySelector('.tag')).toBeNull();
    TestBed.resetTestingModule();
    expect(setup([img(1)], true, '−15%').el.querySelector('.tag')!.textContent).toBe(
      'Промоция −15%',
    );
  });
});
