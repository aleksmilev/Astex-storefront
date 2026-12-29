import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { ContentStore } from '../../../data/content.store';
import { Pack } from '../../../data/pack.model';
import { PackCardComponent } from '../../../shared/product/pack-card.component';
import { SectionHeadComponent } from './section-head.component';

/** "Готови пакети за офис": the visible packs as cards. */
@Component({
  selector: 'astex-packs-section',
  imports: [SectionHeadComponent, PackCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'container', id: 'packs', 'data-cms-group': 'home.packs' },
  template: `
    <astex-section-head [title]="content.text('home.packs.title')()">
      <span class="note">{{ content.text('home.packs.note')() }}</span>
    </astex-section-head>
    <div class="grid">
      @for (pack of packs(); track pack.id) {
        <astex-pack-card [pack]="pack" />
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      padding-top: 48px;
    }
    .note {
      padding-bottom: 10px;
      font-size: 15px;
      color: #5b6676;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
      gap: 20px;
    }
  `,
})
export class PacksSectionComponent {
  protected readonly content = inject(ContentStore);
  readonly packs = input.required<Pack[]>();
}
