import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LogoComponent } from '../shared/ui/logo/logo.component';
import { IconComponent } from '../shared/ui/icon/icon.component';
import { ICONS } from '../shared/ui/icon/icons';

/** Dev-only gallery of the shared UI components (route `/__ui`, registered only in dev mode). */
@Component({
  selector: 'astex-ui-gallery',
  imports: [IconComponent, LogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="container">
      <h1>UI галерия (dev)</h1>

      <h2>Лого</h2>
      <astex-logo />

      <h2>Икони</h2>
      <ul class="icons">
        @for (name of iconNames; track name) {
          <li>
            <astex-icon [name]="name" [size]="28" />
            <span>{{ name }}</span>
          </li>
        }
      </ul>
    </section>
  `,
  styles: `
    .icons {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
      gap: 12px;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      background: var(--paper);
      border: 1px solid var(--line);
      border-radius: var(--radius);
    }
    li span {
      font-size: 13px;
      color: var(--muted);
    }
  `,
})
export class UiGalleryComponent {
  protected readonly iconNames = Object.keys(ICONS);
}
