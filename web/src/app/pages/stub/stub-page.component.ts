import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Placeholder for pages built in later segments: shows the Bulgarian page title as the h1. */
@Component({
  selector: 'astex-stub-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="container">
    <h1>{{ heading() }}</h1>
  </section>`,
  styles: `
    section {
      padding-block: 40px;
    }
  `,
})
export class StubPageComponent {
  /** Bound from the route's `data.heading` (withComponentInputBinding). */
  readonly heading = input('');
}
