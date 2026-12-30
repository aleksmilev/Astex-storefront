import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { BasketStore } from '../../data/basket.store';
import { Pack } from '../../data/pack.model';

/**
 * A ready office pack (home page, packs page). The CTA is a link to `/zapitvane`; a plain click adds the pack
 * to the quote list first (the store shows the toast) and then opens the quote page. On failure it stays put.
 * `<astex-pack-card [pack]="pack" />`
 */
@Component({
  selector: 'astex-pack-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pack().image; as image) {
      <img
        class="pack-photo"
        [src]="image.card ?? image.url"
        [attr.srcset]="image.card ? image.card + ' 480w, ' + image.url + ' 1200w' : null"
        [attr.sizes]="image.card ? '(max-width: 700px) 100vw, 400px' : null"
        [alt]="image.alt"
        loading="lazy"
      />
    }
    <div class="bar">
      <span class="title">{{ pack().title }}</span>
      <span class="seats">{{ pack().seats }}</span>
    </div>
    <div class="content">
      <ul>
        @for (item of pack().items; track $index) {
          <li>{{ item }}</li>
        }
      </ul>
      <div class="footer">
        <span class="note">{{ pack().note }}</span>
        <a class="cta" href="/zapitvane" (click)="request($event)">{{ pack().cta_label }}</a>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      overflow: hidden;
      background: #fff;
      border: 1px solid #dfe3ea;
      border-radius: 6px;
    }
    .pack-photo {
      display: block;
      width: 100%;
      height: 140px;
      margin-bottom: 12px;
      object-fit: cover;
      border-radius: 5px;
    }
    .bar {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      padding: 20px 24px;
      color: #fff;
      background: #181626;
    }
    .title {
      font-family: var(--font-condensed);
      font-weight: 800;
      font-size: 28px;
      line-height: 1.1;
      text-transform: uppercase;
    }
    .seats {
      font-size: 15px;
      font-weight: 700;
      color: var(--lime);
    }
    .content {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 18px;
      padding: 20px 24px 24px;
    }
    ul {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin: 0;
      padding-left: 20px;
      font-size: 15px;
      list-style: square;
    }
    .footer {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-top: auto;
    }
    .note {
      font-size: 14px;
      color: var(--muted);
    }
    .cta {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 46px;
      font-size: 15px;
      font-weight: 700;
      color: #fff;
      background: var(--accent);
      border-radius: 6px;
      text-decoration: none;
    }
    .cta:hover {
      filter: brightness(0.94);
    }
    @media (max-width: 650px) {
      .pack-photo {
        height: 115px;
      }
    }
  `,
})
export class PackCardComponent {
  readonly pack = input.required<Pack>();

  private readonly basket = inject(BasketStore);
  private readonly router = inject(Router);

  protected async request(event: MouseEvent): Promise<void> {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (await this.basket.addToQuote({ packId: this.pack().id })) {
      await this.router.navigateByUrl('/zapitvane');
    }
  }
}
