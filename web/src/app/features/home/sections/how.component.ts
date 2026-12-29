import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ContentStore } from '../../../data/content.store';
import { SectionHeadComponent } from './section-head.component';

/** "Как работим с фирми": four numbered steps. */
@Component({
  selector: 'astex-how',
  imports: [SectionHeadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'container', id: 'how', 'data-cms-group': 'home.how' },
  template: `
    <astex-section-head [title]="content.text('home.how.title')()" />
    <div class="grid">
      @for (n of steps; track n) {
        <div class="step">
          <span class="num">{{ n }}</span>
          <span class="t">{{ content.text('home.how.' + n + '.t')() }}</span>
          <span class="d">{{ content.text('home.how.' + n + '.d')() }}</span>
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      padding-top: 48px;
      padding-bottom: 56px;
    }
    .grid {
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
    .t {
      font-size: 18px;
      font-weight: 800;
      color: #181626;
    }
    .d {
      font-size: 15px;
      color: #414d5f;
    }
  `,
})
export class HowComponent {
  protected readonly content = inject(ContentStore);
  protected readonly steps = [1, 2, 3, 4];
}
