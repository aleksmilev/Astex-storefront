import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

/**
 * Header logo (demo/index.html line 38): a 48 px accent square with the ">_" prompt, the ASTEX wordmark in
 * Sofia Sans Condensed 800 and a tagline. The tagline is projected (it is a CMS text, `shared.brand`);
 * it falls back to the demo wording. It is a link, so the parent supplies the `routerLink`/aria-label host.
 */
@Component({
  selector: 'astex-logo, a[astex-logo]',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="mark"><astex-icon name="logo-prompt" [width]="30" [height]="26" /></span>
    <span class="words">
      <span class="wordmark">{{ brand() }}</span>
      <span class="tagline"><ng-content>ИТ за бизнеса</ng-content></span>
    </span>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 12px;
      text-decoration: none;
    }
    .mark {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      border-radius: 8px;
      background: var(--accent);
      color: #fff;
    }
    .words {
      display: flex;
      flex-direction: column;
      line-height: 1;
    }
    .wordmark {
      font-family: var(--font-condensed);
      font-weight: 800;
      font-size: 32px;
      letter-spacing: 0.02em;
      color: var(--ink);
    }
    .tagline {
      margin-top: 4px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: var(--muted);
    }
    @media (max-width: 760px) {
      .mark {
        width: 40px;
        height: 40px;
      }
      .wordmark {
        font-size: 26px;
      }
      .tagline {
        font-size: 10px;
      }
    }
    @media (max-width: 390px) {
      :host {
        gap: 6px;
      }
      .mark {
        width: 32px;
        height: 32px;
      }
    }
  `,
})
export class LogoComponent {
  /** The wordmark (CMS `shared.brand`). */
  readonly brand = input('ASTEX');
}
