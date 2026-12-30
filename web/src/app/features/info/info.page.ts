import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { breadcrumbLd } from '../../core/seo/json-ld';
import { SeoService } from '../../core/seo/seo.service';
import { metaText } from '../../core/seo/seo-text';
import { BreadcrumbComponent } from '../../shared/ui/breadcrumb/breadcrumb.component';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { NotFoundComponent } from '../not-found/not-found.component';
import { ContactFormComponent } from './contact-form.component';
import { ContactGridComponent } from './contact-grid.component';
import { InfoContentLinksDirective } from './info-content-links.directive';
import { InfoRouteData } from './info.model';

/**
 * `/info/:slug`: server-rendered info page with the grouped nav. `info` comes from the route resolver; an
 * unknown slug renders the 404 page (and the 404 status). The title comes from the route (`infoTitle`).
 * `contact` swaps its first section for the contact grid and shows the contact form under «Изпратете съобщение»;
 * `services` and `how` get their buttons after the content.
 */
@Component({
  selector: 'astex-info-page',
  imports: [
    RouterLink,
    RouterLinkActive,
    BreadcrumbComponent,
    ButtonComponent,
    ContactFormComponent,
    ContactGridComponent,
    InfoContentLinksDirective,
    NotFoundComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    @if (page(); as p) {
      <div class="container info-page" [attr.data-cms-info]="p.slug">
        <astex-breadcrumb [items]="[{ label: p.title }]" />
        <h1>{{ p.title }}</h1>
        @if (p.needs_legal_review) {
          <p class="info-draft" role="note">Проект – предстои правна проверка.</p>
        }
        <p class="info-lead">{{ p.lead }}</p>
        <div class="info-layout">
          <article class="panel info-content" astexInfoContentLinks>
            @if (p.photo; as photo) {
              <img
                class="info-photo"
                [src]="photo.url"
                [alt]="photo.alt"
                width="900"
                height="300"
              />
            }
            @for (section of p.sections; track $index) {
              @if (p.key === 'contact' && $index === 0) {
                <h2>{{ section.heading }}</h2>
                <astex-contact-grid />
              } @else {
                <h2>{{ section.heading }}</h2>
                <div [innerHTML]="section.html"></div>
              }
            }
            @switch (p.key) {
              @case ('contact') {
                <h2>Изпратете съобщение</h2>
                <astex-contact-form />
              }
              @case ('services') {
                <p class="info-actions">
                  <a astexBtn routerLink="/izrabotka-na-saitove">Разгледайте пакетите за сайтове</a>
                </p>
              }
              @case ('how') {
                <p class="info-actions">
                  <a astexBtn routerLink="/katalog">Към каталога</a>
                  <a astexBtn="secondary" routerLink="/zapitvane">Поискай оферта</a>
                </p>
              }
            }
          </article>
          <aside class="panel info-nav" aria-label="Информация">
            @for (group of nav(); track group.name) {
              <h3>{{ group.name }}</h3>
              @for (item of group.pages; track item.slug) {
                <a
                  [routerLink]="['/info', item.slug]"
                  routerLinkActive
                  ariaCurrentWhenActive="page"
                  >{{ item.title }}</a
                >
              }
            }
            <a astexBtn routerLink="/zapitvane" class="info-quote">Поискай оферта</a>
          </aside>
        </div>
      </div>
    } @else {
      <astex-not-found />
    }
  `,
  styles: `
    astex-info-page {
      display: block;
    }
    .info-page {
      padding-block: 28px 56px;
    }
    .info-page h1 {
      margin: 12px 0 8px;
      font-size: 44px;
    }
    .info-draft {
      display: inline-block;
      margin: 0 0 12px;
      padding: 6px 12px;
      border: 1px solid var(--line, #d7d9e0);
      border-radius: 6px;
      background: #fff8dc;
      color: #5b4a00;
      font-size: 14px;
      font-weight: 600;
    }
    .info-lead {
      margin: 0 0 24px;
      font-size: 17px;
      color: var(--muted);
    }
    .info-layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 278px;
      gap: 32px;
      align-items: start;
    }
    .info-layout > .panel {
      background: #fff;
      border: 1px solid var(--line);
      border-radius: 6px;
      min-width: 0;
    }
    .info-content {
      padding: 30px 36px;
    }
    .info-content h2 {
      margin: 32px 0 12px;
      font-size: 26px;
    }
    .info-content h2:first-child,
    .info-content .info-photo + h2 {
      margin-top: 0;
    }
    .info-content p,
    .info-content ul,
    .info-content ol {
      max-width: 76ch;
      line-height: 1.7;
    }
    .info-content ul {
      padding-left: 22px;
    }
    .info-content a {
      color: var(--accent);
    }
    .info-content table {
      border-collapse: collapse;
      width: 100%;
    }
    .info-content th,
    .info-content td {
      padding: 12px;
      border-bottom: 1px solid #dfe3ea;
      text-align: left;
    }
    .info-content th {
      background: #f3f5f8;
    }
    .info-content details {
      padding: 16px 0;
      border-bottom: 1px solid #dfe3ea;
    }
    .info-content summary {
      font-weight: 700;
      cursor: pointer;
    }
    .info-content .info-photo {
      display: block;
      width: 100%;
      max-height: 260px;
      object-fit: cover;
      object-position: center;
      border-radius: 6px;
      margin-bottom: 20px;
    }
    .info-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin: 28px 0 0;
    }
    .info-nav {
      display: grid;
      padding: 24px;
    }
    .info-nav h3 {
      margin: 18px 0 6px;
      padding-top: 15px;
      border-top: 1px solid var(--line);
      font-size: 12px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--muted);
      font-weight: 700;
    }
    .info-nav h3:first-child {
      margin-top: 0;
      padding-top: 0;
      border-top: 0;
    }
    .info-nav a:not([astexBtn]) {
      padding: 9px 10px;
      border-radius: 5px;
      font-size: 15px;
      line-height: 1.25;
      text-decoration: none;
    }
    .info-nav a:not([astexBtn]):hover {
      text-decoration: underline;
    }
    .info-nav a[aria-current='page'] {
      background: #f0edff;
      color: var(--accent);
      font-weight: 700;
    }
    .info-nav .info-quote {
      margin-top: 20px;
    }
    @media (max-width: 760px) {
      .info-page {
        padding-block: 18px 36px;
      }
      .info-page h1 {
        font-size: 34px;
      }
      .info-layout {
        grid-template-columns: 1fr;
        gap: 20px;
      }
      .info-content {
        padding: 20px;
      }
    }
  `,
})
export class InfoPage {
  readonly info = input<InfoRouteData | null>(null);

  protected readonly page = computed(() => this.info()?.page ?? null);
  protected readonly nav = computed(() => this.info()?.nav ?? []);
  private readonly seo = inject(SeoService);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.seo.setJsonLd('breadcrumb', null));
    // A missing page renders NotFoundComponent, which sets its own tags.
    effect(() => {
      const p = this.page();
      if (p) {
        this.seo.set({
          description: metaText(p.lead) || null,
          canonicalPath: `/info/${p.slug}`,
          image: p.photo?.url ?? null,
        });
        this.seo.setJsonLd(
          'breadcrumb',
          breadcrumbLd(this.seo.origin(), [{ name: p.title }], `/info/${p.slug}`),
        );
      } else {
        this.seo.setJsonLd('breadcrumb', null);
      }
    });
  }
}
