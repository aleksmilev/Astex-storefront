import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentStore } from '../../data/content.store';
import { IconComponent } from '../../shared/ui/icon/icon.component';

/**
 * Demo top bar: phone, hours, e-mail on the left, four CMS links on the right. Hidden below 760 px.
 * A link whose href starts with `/` is a router link; anything else is a plain anchor.
 */
@Component({
  selector: 'astex-top-bar',
  imports: [RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'data-cms-group': 'shared.topbar' },
  template: `
    <div class="inner container">
      <div class="info">
        <span class="phone"><astex-icon name="phone" />{{ phone() }}</span>
        <span><astex-icon name="clock" />{{ hours() }}</span>
        <span><astex-icon name="mail" />{{ email() }}</span>
      </div>
      <div class="links">
        @for (link of links(); track link.key) {
          @if (link.href.startsWith('/')) {
            <a [routerLink]="link.href">{{ link.text }}</a>
          } @else {
            <a [href]="link.href">{{ link.text }}</a>
          }
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      border-bottom: 1px solid #dfe3ea;
      font-size: 14px;
      color: #414d5f;
    }
    .inner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0 32px;
      min-height: 44px;
    }
    .info {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 24px;
      padding-block: 8px;
    }
    .info span {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .phone {
      font-weight: 700;
    }
    .links {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 24px;
    }
    .links a {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      color: inherit;
    }
    @media (max-width: 760px) {
      :host {
        display: none;
      }
    }
  `,
})
export class TopBarComponent {
  private readonly content = inject(ContentStore);
  protected readonly phone = this.content.text('shared.phone');
  protected readonly hours = this.content.text('shared.hours');
  protected readonly email = this.content.text('shared.email');

  private readonly link = [1, 2, 3, 4].map((k) => ({
    key: k,
    text: this.content.text(`shared.link${k}`),
    href: this.content.text(`shared.link${k}.href`),
  }));

  protected readonly links = computed(() =>
    this.link
      .map((l) => ({ key: l.key, text: l.text(), href: l.href() }))
      .filter((l) => l.text && l.href),
  );
}
