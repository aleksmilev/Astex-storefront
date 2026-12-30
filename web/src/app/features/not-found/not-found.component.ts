import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoService } from '../../core/seo/seo.service';
import { setNotFoundStatus } from '../../core/ssr/not-found';
import { BreadcrumbComponent } from '../../shared/ui/breadcrumb/breadcrumb.component';
import { ButtonComponent } from '../../shared/ui/button/button.component';

/**
 * The 404 page. Render it wherever a page reports "not found" (unknown info slug, archived product, ...): the
 * constructor sets the SSR response status to 404, so crawlers see a real 404. The route title is set by the
 * route (`**`) or by the page that renders this component via `PageTitleService`.
 */
@Component({
  selector: 'astex-not-found',
  imports: [RouterLink, BreadcrumbComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container page">
      <astex-breadcrumb [items]="[{ label: 'Страницата не е намерена' }]" />
      <h1>Страницата не е намерена</h1>
      <p>Адресът може да е грешен или страницата да е премахната.</p>
      <div class="actions">
        <a astexBtn routerLink="/">Към началната страница</a>
        <a astexBtn="secondary" routerLink="/katalog">Към каталога</a>
      </div>
    </div>
  `,
  styles: `
    .page {
      padding-block: 28px 56px;
    }
    h1 {
      margin: 12px 0 12px;
      font-size: 44px;
    }
    p {
      margin: 0 0 24px;
      color: var(--muted);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    @media (max-width: 760px) {
      .page {
        padding-block: 18px 36px;
      }
      h1 {
        font-size: 34px;
      }
    }
  `,
})
export class NotFoundComponent {
  constructor() {
    setNotFoundStatus();
    inject(SeoService).set({ robots: 'noindex,follow' });
  }
}
