import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { EMPTY, catchError, of, switchMap } from 'rxjs';
import { isBrowser } from '../../core/platform';
import { ProductGridComponent } from '../../shared/product/product-grid.component';
import { CatalogApi } from '../catalog/catalog-api.service';

/**
 * Demo `recommended()`: «Разгледайте още» with a link to the catalog and up to 4 in-stock cards that are not in
 * `exclude`. Browser only. It asks again only when the *set* of excluded ids changes (order and repeats don't
 * count), and renders nothing when the API has no cards or fails.
 */
@Component({
  selector: 'astex-recommended-products',
  imports: [RouterLink, ProductGridComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (cards().length) {
      <section class="customer-recommend">
        <div class="customer-section-head">
          <h2>Разгледайте още</h2>
          <a routerLink="/katalog">Към каталога</a>
        </div>
        <astex-product-grid class="favorite-page-grid" [cards]="cards()" />
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .customer-recommend {
      padding-top: 40px;
    }
    .customer-section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      margin-bottom: 16px;
    }
    h2 {
      margin: 0;
      font-size: 26px;
    }
    .customer-section-head > a {
      font-size: 15px;
      font-weight: 700;
      color: var(--accent);
    }
    astex-product-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    @media (max-width: 850px) {
      astex-product-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @media (max-width: 380px) {
      astex-product-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class RecommendedProductsComponent {
  private readonly catalog = inject(CatalogApi);
  private readonly browser = isBrowser();

  /** Product ids that must not be recommended (the ones already in the cart or favorites). */
  readonly exclude = input<readonly number[]>([]);

  /** Sorted, de-duplicated ids joined into a string, so equal sets are equal values and don't refetch. */
  private readonly key = computed(() =>
    [...new Set(this.exclude())].sort((a, b) => a - b).join(','),
  );

  protected readonly cards = toSignal(
    toObservable(this.key).pipe(
      switchMap((key) =>
        this.browser
          ? this.catalog
              .recommended(key ? key.split(',').map(Number) : [])
              .pipe(catchError(() => of([])))
          : EMPTY,
      ),
    ),
    { initialValue: [] },
  );
}
