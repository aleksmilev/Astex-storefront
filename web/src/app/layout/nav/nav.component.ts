import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { NavigationStart, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { HeaderUiService } from '../header-ui.service';
import { MegaMenuComponent } from './mega-menu.component';
import { VatSwitchComponent } from './vat-switch.component';

const LINKS = [
  { label: 'Промоции', path: '/promotsii', promo: true },
  { label: 'Готови пакети', path: '/paketi', promo: false },
  { label: 'Софтуер и лицензи', path: '/katalog/softuer-i-litsenzi', promo: false },
  { label: 'Услуги и поддръжка', path: '/info/uslugi-i-poddrazhka', promo: false },
  { label: 'Как работим', path: '/info/kak-rabotim', promo: false },
];

/**
 * Dark nav bar: "Категории" trigger with the mega menu, five links and the VAT switch.
 * The menu closes on outside click, Esc (focus returns to the trigger) and navigation. Esc closes an open
 * header popover first. Active links use an exact path match, so query-string variants are not "active".
 */
@Component({
  selector: 'astex-nav',
  imports: [RouterLink, RouterLinkActive, IconComponent, MegaMenuComponent, VatSwitchComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'on-dark', '(document:keydown.escape)': 'onEscape($event)' },
  template: `
    <nav aria-label="Основна навигация">
      <div class="inner container">
        <div class="category-wrap" #wrap>
          <button
            #trigger
            class="trigger"
            type="button"
            aria-controls="category-menu"
            [attr.aria-expanded]="ui.menuOpen()"
            (click)="ui.toggleMenu()"
          >
            <astex-icon name="menu" /><span>Категории</span>
            <astex-icon class="chevron" name="chevron-down" [size]="17" />
          </button>
          <astex-mega-menu id="category-menu" class="mega" [hidden]="!ui.menuOpen()" />
        </div>
        <div class="links">
          @for (link of links; track link.path) {
            <a
              [routerLink]="link.path"
              routerLinkActive
              ariaCurrentWhenActive="page"
              [routerLinkActiveOptions]="{ exact: true }"
              [class.promo-nav]="link.promo"
              >{{ link.label }}</a
            >
          }
        </div>
        <astex-vat-switch />
      </div>
    </nav>
  `,
  styles: `
    :host {
      position: relative;
      z-index: 15;
      display: block;
      color: #fff;
      background: var(--ink);
    }
    .inner {
      position: relative;
      display: flex;
      align-items: stretch;
      gap: 20px;
      min-height: 51px;
    }
    .category-wrap {
      display: flex;
      flex: 0 0 225px;
      align-items: stretch;
    }
    .trigger {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      padding: 0 16px;
      font-size: 17px;
      font-weight: 800;
      text-align: left;
      color: #fff;
      background: var(--accent);
      border: 0;
      cursor: pointer;
    }
    .chevron {
      margin-left: auto;
      transition: transform 0.15s;
    }
    .trigger[aria-expanded='true'] .chevron {
      transform: rotate(180deg);
    }
    .mega {
      position: absolute;
      top: 100%;
      left: 24px;
      width: min(760px, calc(100% - 48px));
    }
    .links {
      display: flex;
      flex: 1;
      align-items: stretch;
      gap: clamp(10px, 1.8vw, 26px);
      min-width: 0;
    }
    .links a {
      display: flex;
      align-items: center;
      padding: 0 2px;
      font-size: 14px;
      font-weight: 700;
      white-space: nowrap;
      color: inherit;
      border-bottom: 3px solid transparent;
      text-decoration: none;
    }
    .links a:hover,
    .links a[aria-current='page'] {
      border-bottom-color: #b4a5ff;
    }
    .links .promo-nav {
      color: var(--lime);
    }
    @media (max-width: 1100px) {
      .inner {
        flex-wrap: wrap;
        gap: 0 16px;
      }
      .category-wrap {
        flex-basis: 185px;
        min-height: 52px;
      }
      .links {
        gap: 18px;
        min-height: 52px;
        overflow: auto;
      }
    }
    @media (max-width: 760px) {
      .inner {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 0 12px;
      }
      .category-wrap {
        grid-column: 1;
        min-height: 46px;
      }
      .trigger {
        max-width: 190px;
        padding: 0 12px;
        font-size: 16px;
      }
      astex-vat-switch {
        grid-column: 2;
        grid-row: 1;
      }
      .links {
        grid-column: 1 / -1;
        grid-row: 2;
        justify-content: flex-start;
        gap: 20px;
        min-height: 44px;
      }
      .mega {
        left: 16px;
        width: calc(100% - 32px);
      }
    }
  `,
})
export class NavComponent {
  protected readonly ui = inject(HeaderUiService);
  protected readonly links = LINKS;
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly wrap = viewChild.required<ElementRef<HTMLElement>>('wrap');

  constructor() {
    const document = inject(DOCUMENT);
    const router = inject(Router);
    const destroyRef = inject(DestroyRef);

    router.events
      .pipe(filter((e) => e instanceof NavigationStart))
      .subscribe(() => this.ui.closeMenu());

    afterNextRender(() => {
      const onClick = (event: MouseEvent) => {
        if (this.ui.menuOpen() && !this.wrap().nativeElement.contains(event.target as Node)) {
          this.ui.closeMenu();
        }
      };
      document.addEventListener('click', onClick);
      destroyRef.onDestroy(() => document.removeEventListener('click', onClick));
    });
  }

  protected onEscape(event: Event): void {
    // An open popover handles Esc itself (task 08.4); the menu only reacts when no popover is open.
    if (this.ui.popover() === null && this.ui.menuOpen()) {
      event.preventDefault();
      this.ui.closeMenu();
      this.trigger().nativeElement.focus();
    }
  }
}
