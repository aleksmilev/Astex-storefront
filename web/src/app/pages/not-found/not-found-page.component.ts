import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ResponseStatus } from '../../core/http-status';

/** Unknown URL: renders a 404 page and sets the SSR response status to 404. */
@Component({
  selector: 'astex-not-found-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="container"><h1>Страницата не е намерена</h1></section>`,
  styles: `
    section {
      padding-block: 40px;
    }
  `,
})
export class NotFoundPageComponent {
  constructor() {
    ResponseStatus.set(404);
  }
}
