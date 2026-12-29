import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentStore } from '../../data/content.store';
import { LogoComponent } from '../../shared/ui/logo/logo.component';
import { HeaderActionsComponent } from './header-actions.component';
import { SearchFormComponent } from './search-form.component';

/** White header: logo (CMS `shared.brand`), search and the favorites/login/cart actions. */
@Component({
  selector: 'astex-header',
  imports: [RouterLink, LogoComponent, SearchFormComponent, HeaderActionsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="inner container">
      <a
        astex-logo
        routerLink="/"
        aria-label="Astex – начало"
        data-cms-group="shared.brand"
        [brand]="brand()"
        >{{ tagline() }}</a
      >
      <astex-search-form />
      <astex-header-actions />
    </div>
  `,
  styles: `
    :host {
      display: block;
      background: #fff;
      border-bottom: 1px solid #e8eaf0;
    }
    .inner {
      display: grid;
      grid-template-columns: 194px minmax(180px, 1fr) auto;
      align-items: center;
      gap: 22px;
      padding-block: 16px;
    }
    @media (max-width: 1100px) {
      .inner {
        grid-template-columns: 170px minmax(150px, 1fr) auto;
        gap: 16px;
      }
    }
    @media (max-width: 760px) {
      .inner {
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 12px;
        padding-block: 12px;
      }
      astex-search-form {
        grid-row: 2;
        grid-column: 1 / -1;
      }
      astex-header-actions {
        grid-column: 2;
        grid-row: 1;
      }
    }
  `,
})
export class HeaderComponent {
  private readonly content = inject(ContentStore);
  protected readonly brand = this.content.text('shared.brand');
  protected readonly tagline = this.content.text('shared.tagline');
}
