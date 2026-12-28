import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Header counter dot (demo `.action-count`). Hidden at 0. The parent must be `position: relative`. */
@Component({
  selector: 'astex-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[hidden]': 'count() <= 0' },
  template: '{{ count() }}',
  styles: `
    :host {
      position: absolute;
      top: -7px;
      right: -11px;
      display: grid;
      place-items: center;
      min-width: 19px;
      height: 19px;
      padding: 0 3px;
      font-size: 11px;
      font-weight: 800;
      color: #fff;
      background: var(--accent);
      border: 2px solid #fff;
      border-radius: 20px;
    }
  `,
})
export class BadgeComponent {
  readonly count = input.required<number>();
}
