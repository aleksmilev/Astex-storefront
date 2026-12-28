import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

/** Demo `customerEmpty`: icon tile, title, text and projected actions (buttons/links). */
@Component({
  selector: 'astex-empty-state',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="icon"><astex-icon [name]="icon()" [size]="36" /></span>
    <h2>{{ title() }}</h2>
    @if (text()) {
      <p>{{ text() }}</p>
    }
    <ng-content />
  `,
  styles: `
    :host {
      display: grid;
      place-items: center;
      align-content: center;
      gap: 10px;
      min-height: 260px;
      padding: 35px 20px;
      text-align: center;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: var(--radius);
    }
    .icon {
      display: grid;
      place-items: center;
      width: 72px;
      height: 72px;
      color: var(--accent);
      background: var(--tint-1);
      border-radius: 16px;
    }
    h2 {
      margin: 4px 0 0;
      font-size: 29px;
    }
    p {
      max-width: 480px;
      margin: 0 0 10px;
      color: var(--muted);
    }
    @media (max-width: 650px) {
      :host {
        min-height: 200px;
      }
      .icon {
        width: 54px;
        height: 54px;
        border-radius: 6px;
      }
    }
  `,
})
export class EmptyStateComponent {
  readonly icon = input('heart');
  readonly title = input.required<string>();
  readonly text = input('');
}
