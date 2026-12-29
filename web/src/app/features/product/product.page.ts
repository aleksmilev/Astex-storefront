import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoService } from '../../core/seo/seo.service';
import { BreadcrumbComponent } from '../../shared/ui/breadcrumb/breadcrumb.component';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { ProductGalleryComponent } from '../../shared/ui/gallery/product-gallery.component';
import { ProductDetail } from './product.model';

/**
 * `/produkt/:slug`. The route resolver hands over the product (`null` = unknown, archived or in an archived
 * category: the resolver already set the 404 status) and the route sets the title. Later tasks fill the three
 * columns and the sections below them.
 */
@Component({
  selector: 'astex-product-page',
  imports: [RouterLink, BreadcrumbComponent, ButtonComponent, ProductGalleryComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (product(); as p) {
      <div class="container page" [attr.data-product-id]="p.id">
        <astex-breadcrumb
          [items]="[
            { label: p.category.name, link: '/katalog/' + p.category.slug },
            { label: p.name },
          ]"
        />
        <div id="product-detail" class="product-detail">
          <astex-product-gallery
            class="detail-visual"
            [images]="p.images"
            [productName]="p.name"
            [promo]="p.price.promo"
            [badge]="p.price.badge"
          />
          <div class="detail-description"></div>
          <div class="detail-buy"></div>
        </div>
        <div class="lower">
          <div class="lower-main">
            <section id="spec"></section>
            <section id="desc"></section>
          </div>
          <section id="ship"></section>
        </div>
        <section id="more"></section>
        <section id="product-question"></section>
      </div>
    } @else {
      <div class="container page">
        <astex-breadcrumb [items]="[{ label: 'Продуктът не е наличен' }]" />
        <div id="product-detail" class="product-detail">
          <div class="panel empty">
            <h2>Продуктът не е наличен</h2>
            <p>Този продукт е премахнат или не съществува.</p>
            <a astexBtn routerLink="/katalog">Към каталога</a>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .page {
      padding-block: 8px 56px;
    }
    .product-detail {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) 340px;
      align-items: start;
      gap: 24px;
      margin-top: 8px;
    }
    .lower {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 340px;
      align-items: start;
      gap: 24px;
      margin-top: 32px;
    }
    .lower-main {
      display: grid;
      gap: 24px;
      min-width: 0;
    }
    section {
      scroll-margin-top: 16px;
    }
    #more,
    #product-question {
      margin-top: 32px;
    }
    #more:empty,
    #product-question:empty,
    .lower:not(:has(*:not(:empty))) {
      display: none;
    }
    .panel.empty {
      grid-column: 1 / -1;
      padding: 32px;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: var(--radius);
    }
    .panel.empty h2 {
      margin: 0 0 8px;
    }
    .panel.empty p {
      margin: 0 0 20px;
      color: var(--muted);
    }
    @media (max-width: 1050px) {
      .product-detail {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      }
      .detail-buy {
        grid-column: 1 / -1;
      }
      .lower {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    @media (max-width: 760px) {
      .product-detail {
        grid-template-columns: minmax(0, 1fr);
        gap: 16px;
      }
      .page {
        padding-block: 4px 36px;
      }
    }
  `,
})
export class ProductPage {
  private readonly seo = inject(SeoService);

  /** Route data `product` (component input binding). */
  readonly product = input<ProductDetail | null>(null);

  constructor() {
    // Unknown products are not indexed; found products are indexable (the default).
    effect(() => this.seo.setRobots(this.product() ? null : 'noindex'));
  }
}
