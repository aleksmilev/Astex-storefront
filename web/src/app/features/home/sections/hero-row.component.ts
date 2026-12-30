import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoService } from '../../../core/seo/seo.service';
import { ContentStore } from '../../../data/content.store';
import { MenuStore } from '../../../data/menu.store';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/**
 * The first home row: the category aside and the hero. In the demo this whole row is the `hero` section, so
 * hiding or moving `hero` moves the aside too. The hero image is the LCP element (eager, high priority).
 */
@Component({
  selector: 'astex-hero-row',
  imports: [RouterLink, IconComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'container' },
  template: `
    <aside aria-label="Категории">
      @for (category of menu.categories(); track category.slug) {
        <a [routerLink]="category.path">
          <astex-icon [name]="category.icon ?? 'tag'" />{{ category.name }}
          <span class="chevron" aria-hidden="true">›</span>
        </a>
      }
    </aside>
    <section class="hero on-dark" data-cms-group="home.hero">
      <div class="copy">
        <h1>
          @for (line of titleLines(); track $index; let last = $last) {
            {{ line }}
            @if (!last) {
              <br />
            }
          }
        </h1>
        <p>{{ content.text('home.hero.lead')() }}</p>
        <div class="actions">
          <a astexBtn="lime" routerLink="/katalog">{{ content.text('home.hero.cta')() }}</a>
          <a class="quote" routerLink="/zapitvane"
            >{{ content.text('home.hero.cta2')() }} <span aria-hidden="true">→</span></a
          >
        </div>
        <div class="note">{{ content.text('home.hero.note')() }}</div>
      </div>
      @if (image(); as img) {
        <img class="image" [src]="img.url" [alt]="img.alt" loading="eager" fetchpriority="high" />
      }
    </section>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: stretch;
      gap: 20px;
      padding-top: 24px;
    }
    aside {
      display: flex;
      flex: 1 1 270px;
      flex-direction: column;
      overflow: hidden;
      background: #fff;
      border: 1px solid #dfe3ea;
      border-radius: 6px;
    }
    aside a {
      display: flex;
      flex-grow: 1;
      align-items: center;
      gap: 12px;
      min-height: 44px;
      padding: 0 16px;
      font-size: 15px;
      font-weight: 600;
      color: inherit;
      border-bottom: 1px solid #eef1f5;
      text-decoration: none;
    }
    aside a:last-child {
      border-bottom: 0;
    }
    aside a:hover {
      color: var(--accent);
      background: #f2effd;
    }
    .chevron {
      margin-left: auto;
      color: #5b6676;
    }
    .hero {
      position: relative;
      display: grid;
      flex: 999 1 540px;
      grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr);
      align-items: stretch;
      min-width: 0;
      overflow: hidden;
      color: #fff;
      background: #191826;
      border-radius: 6px;
    }
    .copy {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: center;
      gap: 18px;
      padding: clamp(28px, 3.8vw, 54px);
      border-top: 4px solid var(--lime);
    }
    h1 {
      margin: 0;
      font-size: clamp(34px, 3.7vw, 52px);
      line-height: 1.08;
      letter-spacing: -0.03em;
      color: #fff;
      text-wrap: balance;
    }
    p {
      margin: 0;
      font-size: 17px;
      line-height: 1.5;
      color: #e0e0e8;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 15px;
      align-items: center;
      margin-top: 8px;
    }
    .quote {
      font-weight: 700;
      color: #fff;
      text-decoration: underline;
      text-underline-offset: 4px;
    }
    .note {
      padding-top: 16px;
      margin-top: 5px;
      font-size: 13px;
      color: #c6c5d3;
      border-top: 1px solid #ffffff30;
    }
    .image {
      width: 100%;
      height: 100%;
      min-height: 320px;
      object-fit: cover;
      object-position: 60% center;
    }
    @media (max-width: 760px) {
      aside {
        flex-direction: row;
        flex-basis: 100%;
        overflow-x: auto;
      }
      aside a {
        flex: none;
        white-space: nowrap;
        border-bottom: 0;
        border-right: 1px solid #eef1f5;
      }
      .chevron {
        display: none;
      }
      .hero {
        grid-template-columns: 1fr;
      }
      .copy {
        gap: 13px;
        padding: 24px 20px;
      }
      h1 {
        font-size: 34px;
      }
      .note {
        font-size: 12px;
      }
      .image {
        height: 185px;
        min-height: 0;
        object-position: center 55%;
      }
    }
  `,
})
export class HeroRowComponent {
  protected readonly content = inject(ContentStore);
  protected readonly menu = inject(MenuStore);
  protected readonly image = this.content.image('home.hero');
  /** The title keeps its line breaks from the CMS (newline → `<br>`). */
  protected readonly titleLines = computed(() =>
    this.content.text('home.hero.title')().split('\n'),
  );

  constructor() {
    // The hero image is the LCP element: start loading it from the HTML head.
    const seo = inject(SeoService);
    effect(() => {
      const url = this.image()?.url;
      seo.setImagePreload('lcp', url ? { href: url } : null);
    });
    inject(DestroyRef).onDestroy(() => seo.setImagePreload('lcp', null));
  }
}
