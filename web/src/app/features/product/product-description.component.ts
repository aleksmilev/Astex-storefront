import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { paragraphs } from './spec-groups';

/** `#desc` panel: the description as escaped paragraphs; spec lines joined with " · " when it is empty. */
@Component({
  selector: 'astex-product-description',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>Описание</h2>
    @for (lines of paragraphs(); track $index) {
      <p>
        @for (line of lines; track $index; let last = $last) {
          {{ line }}
          @if (!last) {
            <br />
          }
        }
      </p>
    }
  `,
  styles: `
    :host {
      display: block;
      padding: 24px;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: var(--radius);
    }
    h2 {
      margin: 0 0 12px;
    }
    p {
      max-width: 76ch;
      margin: 0 0 12px;
      line-height: 1.7;
    }
    p:last-child {
      margin-bottom: 0;
    }
    @media (max-width: 760px) {
      :host {
        padding: 16px;
      }
    }
  `,
})
export class ProductDescriptionComponent {
  readonly description = input('');
  readonly specLines = input<string[]>([]);

  protected readonly paragraphs = computed(() => {
    const own = paragraphs(this.description());
    return own.length > 0 ? own : [[this.specLines().join(' · ')]].filter((p) => p[0] !== '');
  });
}
