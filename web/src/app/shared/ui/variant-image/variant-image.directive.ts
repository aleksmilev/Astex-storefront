import { Directive, computed, input } from '@angular/core';
import { CardImage } from '../../../data/baskets.api';

/** Longest side in pixels of each stored variant (api/config/media.php `variants`). Variants are never upscaled. */
export const VARIANT_SIZES = { thumb: 160, card: 480, full: 1200 } as const;

export type Variant = keyof typeof VARIANT_SIZES;

/**
 * The real pixel size of a variant: the original scaled down so its longest side is the variant size (an original
 * that is smaller keeps its size). `null` when the original size is unknown.
 */
export function variantSize(
  image: Pick<CardImage, 'width' | 'height'>,
  variant: Variant,
): { width: number; height: number } | null {
  const { width, height } = image;
  if (!width || !height) {
    return null;
  }
  const scale = Math.min(1, VARIANT_SIZES[variant] / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * `srcset` over the variants with their real widths (a variant as wide as the previous one is left out, as a small
 * original gives the same size twice); `null` when the size is unknown.
 */
export function variantSrcset(image: CardImage): string | null {
  const entries: string[] = [];
  let last = 0;
  for (const v of ['thumb', 'card', 'full'] as const) {
    const size = variantSize(image, v);
    if (!size) {
      return null;
    }
    if (size.width > last) {
      entries.push(`${image[v]} ${size.width}w`);
      last = size.width;
    }
  }
  return entries.join(', ');
}

/**
 * `<img [astexVariant]="image" sizes="…">`: responsive product image. Sets `src` (the chosen variant), `srcset`
 * with the real widths, `sizes`, and `width`/`height` of the shown variant, so the browser reserves the space (no
 * layout shift). Lazy by default; `priority` marks the LCP image (eager, high fetch priority).
 */
@Directive({
  selector: 'img[astexVariant]',
  host: {
    '[attr.src]': 'src()',
    '[attr.srcset]': 'srcset()',
    '[attr.sizes]': 'srcset() ? sizes() : null',
    '[attr.width]': 'dimensions()?.width',
    '[attr.height]': 'dimensions()?.height',
    '[attr.loading]': 'priority() ? "eager" : "lazy"',
    '[attr.fetchpriority]': 'priority() ? "high" : null',
    '[attr.decoding]': 'priority() ? "sync" : "async"',
  },
})
export class VariantImageDirective {
  readonly astexVariant = input.required<CardImage>();
  /** The variant used as `src` (the fallback of `srcset`). */
  readonly variant = input<Variant>('card');
  /** The `sizes` attribute: how wide the image is laid out at each viewport width. */
  readonly sizes = input('100vw');
  readonly priority = input(false);

  protected readonly src = computed(() => this.astexVariant()[this.variant()]);
  protected readonly srcset = computed(() => variantSrcset(this.astexVariant()));
  protected readonly dimensions = computed(() => variantSize(this.astexVariant(), this.variant()));
}
