import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Demo section head: condensed uppercase `h2` with a purple underline bar and optional right-hand content. */
@Component({
  selector: 'astex-section-head',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>{{ title() }}</h2>
    <ng-content />
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 0 16px;
      margin-bottom: 20px;
      border-bottom: 2px solid #dfe3ea;
    }
    h2 {
      margin: 0 0 -2px;
      padding-bottom: 10px;
      font-family: var(--font-condensed);
      font-weight: 800;
      font-size: 30px;
      line-height: 1.1;
      text-transform: uppercase;
      color: #181626;
      border-bottom: 3px solid var(--accent);
    }
  `,
})
export class SectionHeadComponent {
  readonly title = input.required<string>();
}
