import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MenuStore } from '../../data/menu.store';

/** The panel under the "Категории" trigger: head with "Всички продукти" and one column per menu group. */
@Component({
  selector: 'astex-mega-menu',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <strong>Каталог</strong>
      <a routerLink="/katalog">Всички продукти</a>
    </div>
    <div class="columns">
      @for (group of menu.groups(); track group.id) {
        <div class="group">
          <h3>{{ group.name }}</h3>
          @for (category of group.categories; track category.slug) {
            <a [routerLink]="category.path">{{ category.name }}</a>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      padding: 20px 24px;
      color: var(--ink);
      background: #fff;
      border: 1px solid #e3e1ee;
      border-top: 3px solid var(--accent);
      border-radius: 0 0 6px 6px;
      box-shadow: 0 18px 40px #18162630;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--line);
    }
    .head strong {
      font-size: 21px;
    }
    .head a {
      font-weight: 700;
      color: var(--accent);
    }
    .columns {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 20px;
      padding-top: 16px;
    }
    h3 {
      margin: 0 0 8px;
      font-size: 12px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--muted);
    }
    .group a {
      display: flex;
      align-items: center;
      min-height: 44px;
      padding: 9px 8px;
      font-weight: 600;
      line-height: 1.3;
      border-radius: 5px;
      text-decoration: none;
    }
    .group a:hover {
      color: var(--accent);
      background: #f2effd;
      text-decoration: underline;
    }
    @media (max-width: 760px) {
      :host {
        max-height: 65vh;
        padding: 16px;
        overflow: auto;
      }
      .columns {
        grid-template-columns: 1fr 1fr;
        gap: 12px;
      }
      .group a {
        font-size: 14px;
      }
    }
    @media (max-width: 380px) {
      .columns {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class MegaMenuComponent {
  protected readonly menu = inject(MenuStore);
}
