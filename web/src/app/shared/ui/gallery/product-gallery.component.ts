import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  linkedSignal,
  viewChildren,
} from '@angular/core';
import { CardImage } from '../../../data/baskets.api';
import { VariantImageDirective } from '../variant-image/variant-image.directive';

/** How wide the main image is laid out; also the `imagesizes` of its preload link. */
export const PRODUCT_IMAGE_SIZES = '(max-width: 900px) 100vw, 600px';

/**
 * Product images: one large frame plus a thumbnail row (only with two or more images). The thumbnails are a
 * roving-tabindex toolbar: Left/Right move the selection and the focus. The promo tag matches the card's.
 */
@Component({
  selector: 'astex-product-gallery',
  imports: [VariantImageDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="frame">
      @if (current(); as image) {
        <img
          [astexVariant]="image"
          variant="full"
          [alt]="image.alt || productName()"
          [priority]="true"
          [sizes]="sizes"
        />
      } @else {
        <span class="placeholder">Няма снимка</span>
      }
      @if (promo()) {
        <span class="tag">Промоция{{ badge() ? ' ' + badge() : '' }}</span>
      }
    </div>
    @if (images().length > 1) {
      <div class="thumbs" role="group" aria-label="Снимки на продукта" (keydown)="onKey($event)">
        @for (image of images(); track $index; let i = $index) {
          <button
            #thumb
            type="button"
            [attr.aria-label]="image.alt || 'Изображение ' + (i + 1)"
            [attr.aria-pressed]="i === active()"
            [attr.tabindex]="i === active() ? 0 : -1"
            (click)="select(i)"
          >
            <img [src]="image.thumb" alt="" loading="lazy" />
          </button>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-width: 0;
    }
    .frame {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      aspect-ratio: 1 / 1;
      padding: 26px;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: 6px;
    }
    .frame img {
      width: 100%;
      height: 100%;
      max-height: 400px;
      object-fit: contain;
    }
    .placeholder {
      color: var(--muted);
      font-weight: 700;
    }
    .tag {
      position: absolute;
      top: 14px;
      left: 14px;
      padding: 5px 12px;
      font-size: 13px;
      font-weight: 800;
      color: #181626;
      background: var(--lime);
      border-radius: 4px;
    }
    .thumbs {
      display: flex;
      gap: 12px;
      overflow-x: auto;
      padding-bottom: 2px;
    }
    .thumbs button {
      flex: 1 0 calc((100% - 48px) / 5);
      min-width: 0;
      aspect-ratio: 4 / 3;
      padding: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #fff;
      border: 2px solid #dfe3ea;
      border-radius: 6px;
      cursor: pointer;
    }
    .thumbs button[aria-pressed='true'] {
      border-color: #5038c4;
    }
    .thumbs img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    @media (max-width: 1050px) {
      .frame {
        aspect-ratio: 4 / 3;
      }
    }
  `,
})
export class ProductGalleryComponent {
  protected readonly sizes = PRODUCT_IMAGE_SIZES;
  readonly images = input<CardImage[]>([]);
  readonly productName = input('');
  /** Show the promotion tag (the product has an active promotion). */
  readonly promo = input(false);
  readonly badge = input<string | null>(null);

  /** Index of the selected image; back to the first one when the images change (another product). */
  readonly active = linkedSignal<CardImage[], number>({
    source: this.images,
    computation: () => 0,
  });

  readonly current = computed(() => this.images()[this.active()] ?? null);

  private readonly thumbs = viewChildren<ElementRef<HTMLButtonElement>>('thumb');

  select(index: number): void {
    this.active.set(index);
  }

  onKey(event: KeyboardEvent): void {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) {
      return;
    }
    event.preventDefault();
    const count = this.images().length;
    const next = (this.active() + step + count) % count;
    this.active.set(next);
    this.thumbs()[next]?.nativeElement.focus();
  }
}
