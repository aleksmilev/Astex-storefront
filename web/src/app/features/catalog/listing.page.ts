import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  signal,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
} from '@angular/router';
import { filter, map } from 'rxjs';
import { isBrowser } from '../../core/platform';
import { breadcrumbLd, itemListLd } from '../../core/seo/json-ld';
import { SeoService } from '../../core/seo/seo.service';
import { ProductCardComponent } from '../../shared/product/product-card.component';
import { PageLink, PaginationComponent } from '../../shared/ui/pagination/pagination.component';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { NotFoundComponent } from '../not-found/not-found.component';
import { CategoryHead, ListingData, SortKey } from './catalog.model';
import { ActiveFiltersComponent, FilterRemoval } from './active-filters.component';
import { FilterSidebarComponent, FilterToggle } from './filter-sidebar.component';
import { ListingHeaderComponent } from './listing-header.component';
import { listingDescription, listingSubtitle, listingTitle } from './listing-meta';
import { ListingToolbarComponent } from './listing-toolbar.component';
import { QuantityBannerComponent } from './quantity-banner.component';
import {
  canonicalFor,
  cleared,
  hasFilters,
  poolPath,
  robotsFor,
  toQueryParams,
  withPage,
  withSort,
  withToggled,
  withoutValue,
} from './listing-query';
import { ListingState } from './catalog.model';

type PoolKind = 'all' | 'category' | 'promo' | 'search';

/**
 * The four listings: all products, a category, promotions and search results. The route resolvers hand over the
 * category head (null = unknown or archived: 404 page) and the products for the current URL (`ListingData`);
 * they run again on every query-string change. The title is the route's.
 */
@Component({
  selector: 'astex-listing-page',
  imports: [
    ListingHeaderComponent,
    ListingToolbarComponent,
    FilterSidebarComponent,
    ActiveFiltersComponent,
    PaginationComponent,
    QuantityBannerComponent,
    ProductCardComponent,
    EmptyStateComponent,
    ButtonComponent,
    NotFoundComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (missing() || outOfRange()) {
      <astex-not-found />
    } @else {
      <div class="container page">
        <astex-listing-header
          [title]="title()"
          [subtitle]="subtitle()"
          [intro]="head()?.description ?? ''"
          [categoryId]="head()?.id ?? null"
        />
        @if (listing(); as l) {
          <div class="layout">
            <button
              #filterToggle
              type="button"
              class="mobile-filter"
              aria-controls="catalog-filters"
              [attr.aria-expanded]="filtersOpen()"
              (click)="filtersOpen.set(!filtersOpen())"
            >
              Филтри <span aria-hidden="true">{{ filtersOpen() ? '−' : '＋' }}</span>
            </button>
            <astex-filter-sidebar
              [open]="filtersOpen()"
              (closeRequested)="closeFilters()"
              [facets]="l.response.facets"
              [state]="l.state"
              (toggle)="toggleFilter(l.state, $event)"
              (clear)="clearFilters(l.state)"
            />
            <div class="column">
              <astex-listing-toolbar
                [total]="l.response.meta.total"
                [poolTotal]="l.response.meta.pool_total"
                [sort]="l.state.sort"
                (sortChange)="changeSort(l.state, $event)"
              >
                <astex-active-filters
                  [facets]="l.response.facets"
                  [state]="l.state"
                  (remove)="removeFilter(l.state, $event)"
                />
              </astex-listing-toolbar>
              @if (l.response.meta.total > 0) {
                <astex-quantity-banner />
              }
              <section
                id="catalog-results"
                [attr.aria-busy]="loading()"
                [class.is-loading]="loading()"
              >
                @if (l.response.data.length) {
                  <div id="catalog-grid" class="catalog-grid">
                    @for (card of l.response.data; track card.id) {
                      <astex-product-card [card]="card" [priority]="$index < 4" />
                    }
                  </div>
                } @else {
                  <astex-empty-state
                    icon="search"
                    [title]="'Няма намерени продукти'"
                    [text]="'Променете филтрите или потърсете друг продукт.'"
                  >
                    @if (filtersActive()) {
                      <button
                        type="button"
                        astexBtn="secondary"
                        (click)="clearFilters(l.state, true)"
                      >
                        Изчисти филтрите
                      </button>
                    }
                  </astex-empty-state>
                }
              </section>
              <astex-pagination
                [page]="l.response.meta.page"
                [lastPage]="l.response.meta.last_page"
                [buildLink]="pageLinker()"
              />
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: `
    .page {
      padding-block: 8px 56px;
    }
    .layout {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: 20px;
      margin-top: 20px;
    }
    .mobile-filter {
      display: none;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      min-height: 44px;
      padding: 10px 18px;
      color: var(--accent);
      background: #fff;
      border: 2px solid var(--accent);
      border-radius: var(--radius);
      font-weight: 700;
      font-size: 15px;
    }
    @media (max-width: 760px) {
      .mobile-filter {
        display: inline-flex;
        flex: 1 0 100%;
      }
    }
    .column {
      flex: 999 1 560px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      min-width: 0;
    }
    .catalog-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr));
      gap: 20px;
    }
    #catalog-results {
      transition: opacity 0.15s;
    }
    #catalog-results.is-loading {
      opacity: 0.6;
    }
    @media (prefers-reduced-motion: reduce) {
      #catalog-results {
        transition: none;
      }
    }
    @media (max-width: 760px) {
      .catalog-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }
    }
    @media (max-width: 400px) {
      .catalog-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class ListingPage {
  /** Bound from the route data and the resolvers. */
  readonly poolKind = input.required<PoolKind>({ alias: 'pool' });
  readonly category = input<CategoryHead | null>(null);
  readonly listing = input<ListingData | null>(null);

  private readonly router = inject(Router);
  private readonly seo = inject(SeoService);

  protected readonly toolbar = viewChild(ListingToolbarComponent);
  private readonly filterToggle = viewChild<ElementRef<HTMLButtonElement>>('filterToggle');
  /** The mobile filter drawer; UI state only, not in the URL. It stays open while filters are toggled. */
  protected readonly filtersOpen = signal(false);
  private readonly toolbarEl = viewChild(ListingToolbarComponent, { read: ElementRef });
  private shownPage: number | null = null;
  private readonly browser = isBrowser();

  protected readonly head = computed(() =>
    this.poolKind() === 'category' ? this.category() : null,
  );
  protected readonly missing = computed(() => this.poolKind() === 'category' && !this.category());

  /** `buildLink` for the pagination: the same listing URL with another page. */
  protected readonly pageLinker = computed<(page: number) => PageLink>(() => {
    const l = this.listing();
    const order = (this.head()?.attributes ?? []).map((a) => a.key);
    return (page) =>
      l
        ? {
            path: poolPath(l.pool),
            queryParams: toQueryParams(
              withPage(l.state, page),
              order,
              l.pool.kind === 'search' ? l.pool.q : undefined,
            ),
          }
        : { path: '/katalog', queryParams: {} };
  });

  /** A page beyond the last one of a non-empty result is a 404 (the API answers with an empty page). */
  protected readonly outOfRange = computed(() => {
    const meta = this.listing()?.response.meta;
    return !!meta && meta.total > 0 && meta.page > meta.last_page;
  });

  protected readonly title = computed(() => {
    const l = this.listing();
    return listingTitle(
      l?.pool ?? { kind: this.poolKind() === 'category' ? 'category' : 'all', slug: '' },
      this.head(),
    );
  });
  protected readonly subtitle = computed(() => {
    const l = this.listing();
    return l ? listingSubtitle(l.pool) : '';
  });
  protected readonly filtersActive = computed(() => {
    const l = this.listing();
    return l ? hasFilters(l.state) : false;
  });

  /** True while a navigation to another filter/sort/page of this listing is under way. */
  protected readonly loading = toSignal(
    this.router.events.pipe(
      filter(
        (e) =>
          e instanceof NavigationStart ||
          e instanceof NavigationEnd ||
          e instanceof NavigationCancel ||
          e instanceof NavigationError,
      ),
      map((e) => e instanceof NavigationStart),
    ),
    { initialValue: false },
  );

  constructor() {
    effect(() => {
      const l = this.listing();
      if (this.missing() || !l) {
        return;
      }
      this.seo.set({
        description: listingDescription(l.pool, this.head()),
        canonicalPath: canonicalFor(l.pool, l.state),
        robots: robotsFor(l.pool, l.state),
      });
      // A search is noindex: no structured data for it.
      const indexable = l.pool.kind !== 'search';
      const path = poolPath(l.pool);
      this.seo.setJsonLd(
        'breadcrumb',
        indexable
          ? breadcrumbLd(
              this.seo.origin(),
              [{ name: 'Каталог', path: '/katalog' }, { name: this.title() }],
              path,
            )
          : null,
      );
      this.seo.setJsonLd(
        'itemlist',
        indexable && l.response.data.length ? itemListLd(this.seo.origin(), l.response.data) : null,
      );
    });
    inject(DestroyRef).onDestroy(() => {
      this.seo.setJsonLd('breadcrumb', null);
      this.seo.setJsonLd('itemlist', null);
    });
    // After a client-side move to another page, show the top of the results, not the top of the document.
    effect(() => {
      const page = this.listing()?.response.meta.page ?? null;
      const previous = this.shownPage;
      this.shownPage = page;
      if (this.browser && previous !== null && page !== null && page !== previous) {
        // Later than the router's own scroll-to-top.
        setTimeout(() => {
          const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
          this.toolbarEl()?.nativeElement.scrollIntoView({
            block: 'start',
            behavior: reduce ? 'auto' : 'smooth',
          });
        }, 50);
      }
    });
  }

  /** The URL for a state: attribute keys in category order, `q` kept for searches. */
  protected navigate(state: ListingState): Promise<boolean> {
    const l = this.listing();
    const order = (this.head()?.attributes ?? []).map((a) => a.key);
    const q = l?.pool.kind === 'search' ? l.pool.q : undefined;
    return this.router.navigate([], {
      queryParams: toQueryParams(state, order, q),
      replaceUrl: true,
    });
  }

  protected changeSort(state: ListingState, sort: SortKey): void {
    this.navigate(withSort(state, sort));
  }

  protected toggleFilter(state: ListingState, { group, value }: FilterToggle): void {
    this.navigate(withToggled(state, group, value));
  }

  protected closeFilters(): void {
    this.filtersOpen.set(false);
    this.filterToggle()?.nativeElement.focus();
  }

  /** A chip disappears with its filter, so focus goes to the sort select. */
  protected async removeFilter(
    state: ListingState,
    { group, value }: FilterRemoval,
  ): Promise<void> {
    await this.navigate(withoutValue(state, group, value));
    this.toolbar()?.focusSort();
  }

  /** From the sidebar the button stays; from the empty state it vanishes, so focus moves to the count. */
  protected async clearFilters(state: ListingState, fromEmptyState = false): Promise<void> {
    await this.navigate(cleared(state));
    if (fromEmptyState) {
      this.toolbar()?.focusCount();
    }
  }
}
