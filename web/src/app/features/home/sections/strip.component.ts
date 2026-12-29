import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ContentStore } from '../../../data/content.store';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

const ICONS = ['tag', 'invoice', 'truck', 'shield', 'support'];

/** The five benefit tiles under the hero (icons are fixed per position, texts come from the CMS). */
@Component({
  selector: 'astex-strip',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'container', 'data-cms-group': 'home.strip' },
  template: `
    <div class="box">
      @for (tile of tiles; track tile.n) {
        <div class="tile">
          <span class="icon"><astex-icon [name]="tile.icon" /></span>
          <div>
            <div class="t">{{ content.text('home.strip.' + tile.n + '.t')() }}</div>
            <div class="d">{{ content.text('home.strip.' + tile.n + '.d')() }}</div>
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      padding-top: 20px;
    }
    .box {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(210px, 100%), 1fr));
      background: #fff;
      border: 1px solid #dfe3ea;
      border-radius: 6px;
    }
    .tile {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 18px 20px;
    }
    .icon {
      display: flex;
      flex: none;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      color: var(--accent);
      background: color-mix(in srgb, #5b3fd6 10%, #fff);
      border-radius: 6px;
    }
    .t {
      font-size: 15px;
      font-weight: 800;
      color: #181626;
    }
    .d {
      font-size: 14px;
      color: #5b6676;
    }
  `,
})
export class StripComponent {
  protected readonly content = inject(ContentStore);
  protected readonly tiles = ICONS.map((icon, i) => ({ icon, n: i + 1 }));
}
