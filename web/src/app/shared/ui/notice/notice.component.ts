import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type NoticeTone = 'info' | 'success' | 'warning' | 'danger';

/** Demo `.notice` (v0.5): pale panel with a 4 px coloured left border. */
@Component({
  selector: 'astex-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-tone]': 'tone()' },
  template: '<ng-content />',
  styles: `
    :host {
      display: block;
      padding: 16px;
      background: var(--notice-bg);
      border-left: 4px solid var(--accent);
      border-radius: 4px;
    }
    :host([data-tone='success']) {
      border-left-color: var(--success);
    }
    :host([data-tone='warning']) {
      border-left-color: var(--warning);
    }
    :host([data-tone='danger']) {
      border-left-color: var(--danger);
    }
  `,
})
export class NoticeComponent {
  readonly tone = input<NoticeTone>('info');
}
