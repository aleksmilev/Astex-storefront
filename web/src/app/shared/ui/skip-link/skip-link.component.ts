import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

/** "Към основното съдържание": first focusable element; moves focus to `<main id="main-content" tabindex="-1">`. */
@Component({
  selector: 'astex-skip-link',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template:
    '<a class="skip-link" href="#main-content" (click)="go($event)">Към основното съдържание</a>',
})
export class SkipLinkComponent {
  private readonly document = inject(DOCUMENT);

  protected go(event: Event): void {
    const main = this.document.getElementById('main-content');
    if (main) {
      event.preventDefault();
      main.focus();
      main.scrollIntoView?.();
    }
  }
}
