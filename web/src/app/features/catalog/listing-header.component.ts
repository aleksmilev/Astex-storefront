import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { BreadcrumbComponent } from '../../shared/ui/breadcrumb/breadcrumb.component';

/**
 * Breadcrumb, h1, subtitle and the category intro (the SEO text, plain text with line breaks kept).
 * `categoryId` becomes `data-cms-category` on the h1: the visual editor (segment 15) puts its pencil there.
 */
@Component({
  selector: 'astex-listing-header',
  imports: [BreadcrumbComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-breadcrumb [items]="[{ label: 'Каталог', link: '/katalog' }, { label: title() }]" />
    <div class="title-row">
      <!-- prettier-ignore -->
      <h1 [attr.data-cms-category]="categoryId()" [attr.data-cms-category-name]="title()"
        >{{ title() }}</h1
      >
      @if (subtitle()) {
        <p class="subtitle">{{ subtitle() }}</p>
      }
    </div>
    @if (intro()) {
      <p class="intro">{{ intro() }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .title-row {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 4px 20px;
    }
    h1 {
      margin: 0;
    }
    .subtitle {
      margin: 0;
      font-size: 16px;
      color: var(--text);
    }
    .intro {
      max-width: 900px;
      margin: 12px 0 0;
      color: var(--muted);
      white-space: pre-line;
    }
  `,
})
export class ListingHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly intro = input('');
  readonly categoryId = input<number | null>(null);
}
