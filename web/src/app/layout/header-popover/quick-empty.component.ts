import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from '../../shared/ui/icon/icon.component';

/** Empty state inside the header popover: icon tile, title and a line of text. */
@Component({
  selector: 'astex-quick-empty',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="icon"><astex-icon [name]="icon()" [size]="30" /></span>
    <h3>{{ title() }}</h3>
    <p>{{ text() }}</p>
  `,
  styles: `
    :host {
      display: block;
      padding: 25px 20px 24px;
      text-align: center;
    }
    .icon {
      display: inline-grid;
      place-items: center;
      width: 60px;
      height: 60px;
      margin-bottom: 10px;
      color: var(--accent);
      background: #f2effd;
      border-radius: 6px;
    }
    h3 {
      margin: 2px 0 5px;
      font-size: 18px;
    }
    p {
      max-width: 290px;
      margin: 0 auto;
      font-size: 14px;
      color: var(--muted);
    }
  `,
})
export class QuickEmptyComponent {
  readonly icon = input.required<string>();
  readonly title = input.required<string>();
  readonly text = input.required<string>();
}
