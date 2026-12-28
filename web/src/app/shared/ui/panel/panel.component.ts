import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Demo `.panel`: white box, 1 px line border, 6 px radius. */
@Component({
  selector: 'astex-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<ng-content />',
  styles: `
    :host {
      display: block;
      min-width: 0;
      padding: 24px;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: var(--radius);
    }
    @media (max-width: 760px) {
      :host {
        padding: 16px;
      }
    }
  `,
})
export class PanelComponent {}
