import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SeoService } from '../../core/seo/seo.service';
import { ContentStore } from '../../data/content.store';
import { BreadcrumbComponent } from '../../shared/ui/breadcrumb/breadcrumb.component';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import {
  PRODUCT_IMAGE_SIZES,
  ProductGalleryComponent,
} from '../../shared/ui/gallery/product-gallery.component';
import { variantSrcset } from '../../shared/ui/variant-image/variant-image.directive';
import { EMPTY, catchError } from 'rxjs';
import { ProductApi } from './product-api.service';
import { defaultChoiceIds } from './product-options.component';
import { ProductBuyBoxComponent } from './product-buy-box.component';
import { ProductDeliveryComponent } from './product-delivery.component';
import { ProductDescriptionComponent } from './product-description.component';
import { PRODUCT_QUESTION_COMPONENT } from './product-question.token';
import { RelatedProductsComponent } from './related-products.component';
import { SpecTableComponent } from './spec-table.component';
import { ProductSummaryComponent } from './product-summary.component';
import {
  absoluteUrl,
  buildProductJsonLd,
  productMetaDescription,
  productPageTitle,
} from './product-seo';
import { ProductDetail } from './product.model';

/**
 * `/produkt/:slug`. The route resolver hands over the product (`null` = unknown, archived or in an archived
 * category: the resolver already set the 404 status) and the route sets the title. Later tasks fill the three
 * columns and the sections below them.
 */
@Component({
  selector: 'astex-product-page',
  imports: [
    RouterLink,
    BreadcrumbComponent,
    ButtonComponent,
    ProductGalleryComponent,
    ProductSummaryComponent,
    ProductBuyBoxComponent,
    SpecTableComponent,
    ProductDescriptionComponent,
    ProductDeliveryComponent,
    RelatedProductsComponent,
    NgComponentOutlet,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (current(); as p) {
      <div class="container page" [attr.data-product-id]="p.id" [attr.data-cms-product]="p.sku">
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
          <astex-product-summary
            class="detail-description"
            [product]="p"
            (selectionChange)="selectedChoiceIds.set($event)"
          />
          <astex-product-buy-box
            class="detail-buy"
            [product]="p"
            [selectedChoiceIds]="selectedChoiceIds()"
            (reload)="reload()"
          />
        </div>
        <div class="lower">
          <div class="lower-main">
            <section id="spec"><astex-spec-table [product]="p" /></section>
            <section id="desc">
              <astex-product-description [description]="p.description" [specLines]="p.spec_lines" />
            </section>
          </div>
          <section id="ship">
            <astex-product-delivery [inStock]="p.in_stock" [warranty]="p.warranty" />
          </section>
        </div>
        <astex-related-products [related]="p.related" />
        <section id="product-question" class="product-question-wrap">
          @if (questionComponent) {
            <ng-container
              *ngComponentOutlet="
                questionComponent;
                inputs: { product: { id: p.id, name: p.name, sku: p.sku } }
              "
            />
          }
        </section>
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
    /* An empty slot keeps zero height but stays a scroll target for #product-question links. */
    #product-question:not(:empty) {
      margin-top: 32px;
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
  private readonly api = inject(ProductApi);
  private readonly company = inject(ContentStore).text('shared.company');

  /** The question form of segment 12 (null until it provides one). */
  protected readonly questionComponent = inject(PRODUCT_QUESTION_COMPONENT);

  /** Route data `product` (component input binding). */
  readonly product = input<ProductDetail | null>(null);

  /** The product on screen: the route's, replaced by a fresh copy after `reload()`. */
  protected readonly current = linkedSignal<ProductDetail | null>(() => this.product());

  /** Chosen option choice ids in group order (the buy box prices from them, task 10.4). */
  readonly selectedChoiceIds = linkedSignal(() =>
    defaultChoiceIds(this.current()?.option_groups ?? []),
  );

  constructor() {
    effect(() => this.applySeo(this.current()));
    inject(DestroyRef).onDestroy(() => this.clearJsonLd());
  }

  /** Meta description, canonical, Open Graph and JSON-LD of the product; a missing one is `noindex,follow`. */
  private applySeo(p: ProductDetail | null): void {
    if (!p) {
      this.seo.set({ robots: 'noindex,follow' });
      this.clearJsonLd();
      return;
    }
    const origin = this.seo.origin();
    this.seo.set({
      type: 'product',
      title: productPageTitle(p),
      description: productMetaDescription(p),
      canonicalPath: `/produkt/${p.slug}`,
      image: p.images[0] ? absoluteUrl(origin, p.images[0].full) : null,
    });
    const [product, breadcrumb] = buildProductJsonLd(p, origin, this.company());
    const hero = p.images[0];
    this.seo.setImagePreload(
      'lcp',
      hero
        ? {
            href: hero.full,
            srcset: variantSrcset(hero),
            sizes: PRODUCT_IMAGE_SIZES,
          }
        : null,
    );
    this.seo.setJsonLd('product', product);
    this.seo.setJsonLd('breadcrumb', breadcrumb);
  }

  private clearJsonLd(): void {
    this.seo.setImagePreload('lcp', null);
    this.seo.setJsonLd('product', null);
    this.seo.setJsonLd('breadcrumb', null);
  }

  /**
   * Re-reads the product after a refused add-to-cart (it may be on request or gone by now); a product that is
   * no longer visible turns the page into the not-found panel.
   */
  protected reload(): void {
    const slug = this.current()?.slug;
    if (!slug) {
      return;
    }
    this.api
      .getProduct(slug)
      .pipe(catchError(() => EMPTY))
      .subscribe((result) => this.current.set(result.kind === 'found' ? result.product : null));
  }
}
