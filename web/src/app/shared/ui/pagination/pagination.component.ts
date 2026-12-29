import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { pageWindow } from './page-window';

export interface PageLink {
  path: string;
  queryParams: Params;
}

interface Item {
  kind: 'page' | 'gap';
  page: number;
  current: boolean;
  link?: PageLink;
}

/**
 * Previous / page numbers / next as real links (`routerLink` with query params), so the server-rendered HTML is
 * crawlable. `buildLink(n)` gives the route for page n. Hidden for a single page.
 */
@Component({
  selector: 'astex-pagination',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (lastPage() > 1) {
      <nav class="pagination" aria-label="Страници">
        @if (page() > 1) {
          <a
            class="step"
            rel="prev"
            [routerLink]="link(page() - 1).path"
            [queryParams]="link(page() - 1).queryParams"
            >Предишна</a
          >
        } @else {
          <span class="step" aria-disabled="true">Предишна</span>
        }
        @for (item of items(); track $index) {
          @if (item.kind === 'gap') {
            <span class="gap" aria-hidden="true">…</span>
          } @else if (item.current) {
            <span class="num current" aria-current="page">{{ item.page }}</span>
          } @else {
            <a
              class="num"
              [routerLink]="item.link!.path"
              [queryParams]="item.link!.queryParams"
              [attr.aria-label]="'Страница ' + item.page"
              >{{ item.page }}</a
            >
          }
        }
        @if (page() < lastPage()) {
          <a
            class="step"
            rel="next"
            [routerLink]="link(page() + 1).path"
            [queryParams]="link(page() + 1).queryParams"
            >Следваща</a
          >
        } @else {
          <span class="step" aria-disabled="true">Следваща</span>
        }
      </nav>
    }
  `,
  styles: `
    .pagination {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 8px;
      margin-top: 24px;
    }
    .step,
    .num,
    .gap {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 44px;
      min-height: 44px;
      padding: 0 14px;
      border-radius: var(--radius);
      font-weight: 700;
    }
    .step,
    .num {
      color: var(--accent);
      background: #fff;
      border: 1px solid #c5ccd8;
    }
    a:hover {
      text-decoration: none;
      background: var(--tint-1);
    }
    .current {
      color: #fff;
      background: var(--accent);
      border-color: var(--accent);
    }
    .step[aria-disabled='true'] {
      color: var(--muted);
      background: var(--notice-bg);
      border-color: var(--line);
    }
    .gap {
      padding: 0 4px;
      color: var(--muted);
    }
  `,
})
export class PaginationComponent {
  readonly page = input.required<number>();
  readonly lastPage = input.required<number>();
  readonly buildLink = input.required<(page: number) => PageLink>();

  protected readonly items = computed<Item[]>(() =>
    pageWindow(this.page(), this.lastPage()).map((n) =>
      n === '…'
        ? { kind: 'gap', page: 0, current: false }
        : { kind: 'page', page: n, current: n === this.page(), link: this.buildLink()(n) },
    ),
  );

  protected link(page: number): PageLink {
    return this.buildLink()(page);
  }
}
