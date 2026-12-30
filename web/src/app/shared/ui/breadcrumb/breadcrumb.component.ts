import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface Crumb {
  label: string;
  /** Router path. The last crumb is the current page and has no link. */
  link?: string;
}

/** `Начало › Категория › Текуща страница`. "Начало" is added automatically; pass the rest. */
@Component({
  selector: 'astex-breadcrumb',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav aria-label="Навигационна пътечка">
      <a routerLink="/">Начало</a>
      @for (item of items(); track $index; let last = $last) {
        <span aria-hidden="true">›</span>
        @if (last || !item.link) {
          <span class="current" [attr.aria-current]="last ? 'page' : null">{{ item.label }}</span>
        } @else {
          <a [routerLink]="item.link">{{ item.label }}</a>
        }
      }
    </nav>
  `,
  styles: `
    nav {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      gap: 8px;
      font-size: 14px;
      color: var(--muted);
    }
    a {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      flex: none;
      white-space: nowrap;
    }
    span {
      flex: none;
    }
    /* One fixed line: the web-font swap can't re-wrap it and shift the page. */
    .current {
      flex: 0 1 auto;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: 700;
      color: var(--text);
    }
  `,
})
export class BreadcrumbComponent {
  readonly items = input.required<Crumb[]>();
}
