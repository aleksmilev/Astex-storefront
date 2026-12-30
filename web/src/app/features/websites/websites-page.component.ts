import { ChangeDetectionStrategy, Component, DestroyRef, inject, viewChild } from '@angular/core';
import { breadcrumbLd } from '../../core/seo/json-ld';
import { SeoService } from '../../core/seo/seo.service';
import { BreadcrumbComponent } from '../../shared/ui/breadcrumb/breadcrumb.component';
import { SectionHeadComponent } from '../home/sections/section-head.component';
import { WebsiteFormComponent } from './website-form.component';
import { SiteType, WEBSITE_PACKAGES, WEBSITE_STEPS } from './websites.data';

export const WEBSITES_DESCRIPTION =
  'Изработка на фирмени сайтове и онлайн магазини — дизайн, изработка, домейн, хостинг и поддръжка. Пакети от 390 € без ДДС.';

/**
 * `/izrabotka-na-saitove`, server-rendered: the hero, three example packages, the steps and the inquiry form
 * (demo `websites.html`). The package buttons preselect the site type in the form below.
 */
@Component({
  selector: 'astex-websites-page',
  imports: [BreadcrumbComponent, SectionHeadComponent, WebsiteFormComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container crumbs">
      <astex-breadcrumb
        [items]="[
          { label: 'Услуги', link: '/info/uslugi-i-poddrazhka' },
          { label: 'Изработка на сайтове' },
        ]"
      />
    </div>

    <div class="container hero-wrap">
      <section class="hero">
        <div class="hero-text">
          <span class="badge">Услуга</span>
          <h1>Изработка на сайтове и онлайн магазини</h1>
          <p>
            Правим фирмени сайтове и онлайн магазини от заданието до пускането: дизайн, изработка,
            домейн, хостинг и поддръжка след това.
          </p>
          <a class="lime" href="#form" (click)="toForm($event)">Изпрати запитване</a>
        </div>
        <svg
          viewBox="0 0 340 230"
          role="img"
          aria-label="Илюстрация на сайт в прозорец на браузър"
          fill="none"
          stroke="#e6ebf2"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <rect x="6" y="6" width="328" height="218" rx="8" fill="#181626" />
          <path d="M6 36h328M22 21h.01M34 21h.01M46 21h.01" />
          <path d="M70 21h170" stroke="#5b6b82" />
          <rect x="24" y="54" width="150" height="86" rx="4" stroke="#c8f03c" />
          <path d="M192 62h118M192 80h96M192 98h108" stroke="#8a97aa" />
          <rect x="192" y="116" width="70" height="24" rx="4" fill="#c8f03c" stroke="#c8f03c" />
          <path d="M24 160h84v46H24zM128 160h84v46h-84zM232 160h84v46h-84z" stroke="#8a97aa" />
        </svg>
      </section>
    </div>

    <section class="container block">
      <astex-section-head title="Примерни пакети">
        <span class="note">Съдържанието на пакетите е примерно и се уточнява по задание</span>
      </astex-section-head>
      <div class="cards">
        @for (pack of packages; track pack.type) {
          <article class="card">
            <div class="head">
              <span class="name">{{ pack.name }}</span>
              <span class="tagline">{{ pack.tagline }}</span>
            </div>
            <div class="body">
              <ul>
                @for (bullet of pack.bullets; track $index) {
                  <li>{{ bullet }}</li>
                }
              </ul>
              <div class="foot">
                <span class="price">{{ pack.price }}</span>
                <a class="cta" href="#form" (click)="choose($event, pack.type)">Искам оферта</a>
              </div>
            </div>
          </article>
        }
      </div>
    </section>

    <section class="container block">
      <astex-section-head title="Как протича" />
      <div class="steps">
        @for (step of steps; track step.title; let i = $index) {
          <div class="step">
            <span class="num">{{ i + 1 }}</span>
            <span class="step-title">{{ step.title }}</span>
            <span class="step-text">{{ step.text }}</span>
          </div>
        }
      </div>
    </section>

    <section class="container block last">
      <astex-website-form />
    </section>
  `,
  styles: `
    :host {
      display: block;
    }
    .crumbs {
      padding-top: 8px;
    }
    .hero-wrap {
      padding-top: 8px;
    }
    .hero {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 32px;
      padding: 48px clamp(24px, 3.4vw, 56px);
      color: #fff;
      background-color: #181626;
      background-image:
        linear-gradient(rgba(255, 255, 255, 0.05) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1px, transparent 1px);
      background-size: 32px 32px;
      border-radius: 6px;
    }
    .hero-text {
      flex: 1 1 420px;
      min-width: 0;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 18px;
    }
    .badge {
      padding: 5px 12px;
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #181626;
      background: var(--lime);
      border-radius: 4px;
    }
    h1 {
      margin: 0;
      color: #fff;
      font-family: var(--font-condensed);
      font-weight: 800;
      font-size: clamp(36px, 3.9vw, 56px);
      line-height: 1.02;
      text-transform: uppercase;
      text-wrap: balance;
    }
    .hero p {
      margin: 0;
      max-width: 560px;
      font-size: 18px;
      line-height: 1.5;
      color: #d5dbe4;
    }
    .lime {
      display: inline-flex;
      align-items: center;
      min-height: 50px;
      margin-top: 6px;
      padding: 0 26px;
      font-size: 16px;
      font-weight: 800;
      color: #181626;
      text-decoration: none;
      background: var(--lime);
      border-radius: 6px;
    }
    svg {
      flex: 0 1 360px;
      min-width: 0;
      max-width: 100%;
      height: auto;
    }
    .block {
      padding-top: 48px;
    }
    .block.last {
      padding-bottom: 56px;
    }
    .note {
      padding-bottom: 10px;
      font-size: 15px;
      color: #5b6676;
    }
    .cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
      gap: 20px;
    }
    .card {
      display: flex;
      flex-direction: column;
      overflow: hidden;
      background: #fff;
      border: 1px solid #dfe3ea;
      border-radius: 6px;
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 4px 12px;
      padding: 20px 24px;
      color: #fff;
      background: #181626;
    }
    .name {
      font-family: var(--font-condensed);
      font-weight: 800;
      font-size: 28px;
      line-height: 1.1;
      text-transform: uppercase;
    }
    .tagline {
      font-size: 15px;
      font-weight: 700;
      color: var(--lime);
    }
    .body {
      flex-grow: 1;
      display: flex;
      flex-direction: column;
      gap: 18px;
      padding: 20px 24px 24px;
    }
    .body ul {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin: 0;
      padding-left: 20px;
      font-size: 15px;
      list-style: square;
    }
    .foot {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-top: auto;
    }
    .price {
      font-size: 17px;
      font-weight: 800;
      color: #181626;
    }
    .cta {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 46px;
      font-size: 15px;
      font-weight: 700;
      color: #fff;
      text-decoration: none;
      background: var(--accent);
      border-radius: 6px;
    }
    .steps {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
      gap: 20px;
    }
    .step {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 22px 24px;
      background: #fff;
      border: 1px solid #dfe3ea;
      border-radius: 6px;
    }
    .num {
      font-family: var(--font-condensed);
      font-weight: 800;
      font-size: 44px;
      line-height: 1;
      color: var(--accent);
    }
    .step-title {
      font-size: 18px;
      font-weight: 800;
      color: #181626;
    }
    .step-text {
      font-size: 15px;
      color: #414d5f;
    }
  `,
})
export class WebsitesPage {
  protected readonly packages = WEBSITE_PACKAGES;
  protected readonly steps = WEBSITE_STEPS;
  private readonly form = viewChild.required(WebsiteFormComponent);

  constructor() {
    const seo = inject(SeoService);
    seo.set({ description: WEBSITES_DESCRIPTION, canonicalPath: '/izrabotka-na-saitove' });
    seo.setJsonLd(
      'breadcrumb',
      breadcrumbLd(
        seo.origin(),
        [{ name: 'Услуги', path: '/info/uslugi-i-poddrazhka' }, { name: 'Изработка на сайтове' }],
        '/izrabotka-na-saitove',
      ),
    );
    inject(DestroyRef).onDestroy(() => seo.setJsonLd('breadcrumb', null));
  }

  protected choose(event: Event, type: SiteType): void {
    event.preventDefault();
    this.form().selectType(type);
  }

  protected toForm(event: Event): void {
    event.preventDefault();
    this.form().selectType();
  }
}
