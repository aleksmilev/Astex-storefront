import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { SeoService } from '../../core/seo/seo.service';
import { NotFoundComponent } from '../not-found/not-found.component';
import { CatalogApi } from './catalog-api.service';
import { CategoryHead, ListingResponse, Pool } from './catalog.model';
import { ListingHeaderComponent } from './listing-header.component';
import { listingDescription, listingSubtitle, listingTitle } from './listing-meta';
import { parseListingUrl } from './listing-query';

type PoolKind = 'all' | 'category' | 'promo' | 'search';

/**
 * The four listings: all products, a category, promotions and search results. The pool comes from the route
 * (`data.pool`; the title is the route's), the filter/sort/page state from the query string. The category head arrives from
 * `categoryResolver` (null = unknown or archived category: 404 page).
 */
@Component({
  selector: 'astex-listing-page',
  imports: [ListingHeaderComponent, NotFoundComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (missing()) {
      <astex-not-found />
    } @else {
      <div class="container page">
        <astex-listing-header
          [title]="title()"
          [subtitle]="subtitle()"
          [intro]="head()?.description ?? ''"
          [categoryId]="head()?.id ?? null"
        />
        @if (result(); as r) {
          <p class="count" role="status" aria-live="polite">
            {{ r.meta.total }} от {{ r.meta.pool_total }} продукта
          </p>
        }
      </div>
    }
  `,
  styles: `
    .page {
      padding-block: 8px 56px;
    }
    .count {
      margin: 20px 0 0;
      color: var(--muted);
    }
  `,
})
export class ListingPage {
  /** Bound from the route data / resolver. */
  readonly poolKind = input.required<PoolKind>({ alias: 'pool' });
  readonly category = input<CategoryHead | null>(null);

  private readonly route = inject(ActivatedRoute);
  private readonly catalog = inject(CatalogApi);
  private readonly seo = inject(SeoService);

  private readonly slug = toSignal(
    this.route.paramMap.pipe(map((p) => p.get('categorySlug') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('categorySlug') ?? '' },
  );
  private readonly query = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  protected readonly head = computed(() =>
    this.poolKind() === 'category' ? this.category() : null,
  );
  protected readonly missing = computed(() => this.poolKind() === 'category' && !this.category());

  protected readonly pool = computed<Pool>(() => {
    switch (this.poolKind()) {
      case 'category':
        return { kind: 'category', slug: this.slug() };
      case 'search':
        return { kind: 'search', q: (this.query().get('q') ?? '').trim() };
      case 'promo':
        return { kind: 'promo' };
      default:
        return { kind: 'all' };
    }
  });

  protected readonly title = computed(() => listingTitle(this.pool(), this.head()));
  protected readonly subtitle = computed(() => listingSubtitle(this.pool()));

  private readonly state = computed(() => {
    const keys = (this.head()?.attributes ?? []).map((a) => a.key);
    const params: Record<string, string | string[]> = {};
    for (const key of this.query().keys) {
      params[key] = this.query().getAll(key);
    }
    return parseListingUrl(params, keys);
  });

  protected readonly result = toSignal<ListingResponse | undefined>(
    toObservable(
      computed(() => ({ pool: this.pool(), state: this.state(), skip: this.missing() })),
    ).pipe(
      switchMap(({ pool, state, skip }) =>
        skip
          ? of(undefined)
          : this.catalog.listProducts(pool, state).pipe(catchError(() => of(undefined))),
      ),
    ),
  );

  constructor() {
    effect(() => {
      if (this.missing()) {
        return;
      }
      this.seo.setDescription(listingDescription(this.pool(), this.head()));
    });
  }
}
