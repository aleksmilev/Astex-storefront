import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { SeoService } from '../../core/seo/seo.service';
import { plural } from '../../core/format/plural';
import { ShopConfigStore } from '../../core/pricing/shop-config.store';
import { BasketStore } from '../../data/basket.store';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { PanelComponent } from '../../shared/ui/panel/panel.component';
import { CartSummaryComponent } from './cart-summary.component';
import { CartTableComponent } from './cart-table.component';
import { CheckoutStepsComponent } from '../customer/checkout-steps.component';
import { CustomerEmptyComponent } from '../customer/customer-empty.component';
import { CustomerShellComponent } from '../customer/customer-shell.component';
import { RecommendedProductsComponent } from '../customer/recommended-products.component';

/**
 * `/kolichka`, client-rendered (nothing personal is fetched or rendered on the server). The shell, steps, empty
 * state, loading skeleton, error panel and recommendations live here, around the table and the summary.
 * Prices come from the server's priced cart (basket store).
 */
@Component({
  selector: 'astex-cart-page',
  imports: [
    CustomerShellComponent,
    CheckoutStepsComponent,
    CustomerEmptyComponent,
    RecommendedProductsComponent,
    PanelComponent,
    ButtonComponent,
    CartTableComponent,
    CartSummaryComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-customer-shell title="Количка" [description]="subtitle()">
      @switch (status()) {
        @case ('loading') {
          <div class="customer-cart-layout" aria-busy="true">
            <astex-panel class="skeleton">
              <span class="bar wide"></span><span class="bar"></span><span class="bar wide"></span>
              <span class="bar"></span>
            </astex-panel>
            <astex-panel class="skeleton summary">
              <span class="bar"></span><span class="bar wide"></span><span class="bar"></span>
            </astex-panel>
          </div>
        }
        @case ('error') {
          <astex-panel class="error" role="alert">
            <p>Количката не може да бъде заредена. Опитайте отново.</p>
            <button astexBtn type="button" (click)="retry()">Опитай отново</button>
          </astex-panel>
        }
        @default {
          @if (isEmpty()) {
            <astex-customer-empty
              icon="cart"
              title="Количката е празна"
              text="Добавете нужните продукти от каталога, за да продължите към поръчка."
            />
          } @else {
            <astex-checkout-steps [current]="1" />
            <div class="customer-cart-layout">
              <astex-cart-table [lines]="lines()" (lastRemoved)="focusHeadingAfterRender()" />
              <astex-cart-summary
                [totals]="totals()"
                [shippingCents]="shippingCents()"
                [canCheckout]="canCheckout()"
              />
            </div>
          }
          <astex-recommended-products [exclude]="productIds()" />
        }
      }
    </astex-customer-shell>
  `,
  styles: `
    .customer-cart-layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 330px;
      gap: 24px;
      align-items: start;
    }
    .skeleton {
      display: grid;
      gap: 18px;
      padding: 24px;
    }
    .bar {
      display: block;
      height: 22px;
      width: 60%;
      background: #eceef2;
      border-radius: 4px;
    }
    .bar.wide {
      width: 100%;
      height: 70px;
    }
    .skeleton.summary .bar.wide {
      height: 40px;
    }
    .error {
      display: grid;
      justify-items: start;
      gap: 14px;
    }
    .error p {
      margin: 0;
    }
    @media (max-width: 1100px) {
      .customer-cart-layout {
        grid-template-columns: minmax(0, 1fr) 292px;
      }
    }
    @media (max-width: 850px) {
      .customer-cart-layout {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class CartPage {
  private readonly basket = inject(BasketStore);
  private readonly seo = inject(SeoService);

  private readonly shop = inject(ShopConfigStore);
  private readonly injector = inject(Injector);
  private readonly retrying = signal(false);
  protected readonly shell = viewChild.required(CustomerShellComponent);

  protected readonly lines = this.basket.cartLines;

  /** Σ qty of the available lines (what the header badge shows). */
  protected readonly itemCount = computed(() =>
    this.lines().reduce((n, l) => (l.available ? n + l.qty : n), 0),
  );

  /** No lines at all. A cart with only unavailable lines is not empty: it shows its rows (11.3). */
  protected readonly isEmpty = computed(() => this.lines().length === 0);

  /** Ids of the products in the cart, so the recommendations skip them (qty changes don't change this). */
  protected readonly productIds = computed(() =>
    this.lines().flatMap((l) => (l.product ? [l.product.id] : [])),
  );

  protected readonly totals = computed(() => this.basket.cart().totals);

  /** At least one line can be ordered: available (the server marks on-request and missing lines unavailable). */
  protected readonly canCheckout = computed(() =>
    this.lines().some((l) => l.available && (l.product?.in_stock ?? false)),
  );

  protected readonly shippingCents = computed(
    () => this.shop.config()?.shipping.delivery_cents ?? null,
  );

  protected readonly status = computed<'loading' | 'error' | 'ready'>(() => {
    if (this.retrying() || !this.basket.loaded()) return 'loading';
    return this.basket.loadFailed() ? 'error' : 'ready';
  });

  protected readonly subtitle = computed(() => {
    const n = this.itemCount();
    return n === 0
      ? 'Прегледайте избраните от вас продукти.'
      : `${plural(n, 'продукт', 'продукта')} във вашата количка`;
  });

  constructor() {
    this.seo.setRobots('noindex');
    inject(DestroyRef).onDestroy(() => this.seo.setRobots(null));
  }

  /** The table is gone once the last line is removed: wait for the empty state to render, then focus the h1. */
  protected focusHeadingAfterRender(): void {
    afterNextRender(() => this.shell().focusHeading(), { injector: this.injector });
  }

  protected async retry(): Promise<void> {
    this.retrying.set(true);
    try {
      await this.basket.load();
    } finally {
      this.retrying.set(false);
    }
  }
}
