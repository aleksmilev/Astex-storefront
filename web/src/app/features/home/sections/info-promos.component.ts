import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentStore } from '../../../data/content.store';

/**
 * Two promo blocks side by side. The photos are CSS background images behind a gradient and carry no
 * information the text does not already give, so they are decorative (no alt text needed).
 */
@Component({
  selector: 'astex-info-promos',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'container' },
  template: `
    @for (promo of promos; track promo.n) {
      <div
        class="promo"
        [class.lime]="promo.n === 0"
        [attr.data-cms-group]="'home.info.' + promo.n"
        [style.background-image]="background(promo.n)"
      >
        <span class="eyebrow">{{ text(promo.n, 'eyebrow') }}</span>
        <span class="title">{{ text(promo.n, 'title') }}</span>
        <span class="text">{{ text(promo.n, 'text') }}</span>
        <a class="cta" [routerLink]="promo.path">{{ text(promo.n, 'cta') }}</a>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(420px, 100%), 1fr));
      gap: 20px;
      padding-top: 48px;
    }
    .promo {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
      min-height: 210px;
      padding: 28px clamp(20px, 2.3vw, 32px);
      color: #181626;
      background-color: #fff;
      background-position: right center;
      background-size: cover;
      border: 1px solid #dfe3ea;
      border-radius: 6px;
    }
    .promo.lime {
      background-color: #c8f03c;
      border-color: #c8f03c;
    }
    .eyebrow {
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #5b6676;
    }
    .lime .eyebrow {
      color: #181626;
    }
    .title {
      font-family: var(--font-condensed);
      font-weight: 800;
      font-size: 32px;
      line-height: 1.05;
      text-transform: uppercase;
    }
    .text {
      max-width: 62%;
      font-size: 15px;
      color: #414d5f;
    }
    .lime .text {
      color: #181626;
    }
    .cta {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      padding: 0 20px;
      margin-top: 6px;
      font-size: 15px;
      font-weight: 700;
      color: #fff;
      background: var(--accent);
      border-radius: 6px;
      text-decoration: none;
    }
    .lime .cta {
      background: #181626;
    }
    @media (max-width: 760px) {
      .text {
        max-width: none;
      }
    }
  `,
})
export class InfoPromosComponent {
  private readonly content = inject(ContentStore);
  protected readonly promos = [
    { n: 0, path: '/katalog/softuer-i-litsenzi' },
    { n: 1, path: '/izrabotka-na-saitove' },
  ];

  protected text(n: number, field: string): string {
    return this.content.text(`home.info.${n}.${field}`)();
  }

  /** The gradient fades the photo out towards the text side, as in the demo. */
  protected background(n: number): string | null {
    const url = this.content.image(`home.info.${n}`)()?.url;
    if (!url) return null;
    const base = n === 0 ? '#c8f03c' : '#fff';
    const fade =
      n === 0 ? `${base} 25%, #c8f03ce8 55%, #c8f03c40` : `${base} 25%, #fffffff2 53%, #ffffff66`;
    return `linear-gradient(90deg, ${fade}), url("${url}")`;
  }
}
