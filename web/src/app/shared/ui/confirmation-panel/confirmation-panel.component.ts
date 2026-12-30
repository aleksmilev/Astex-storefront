import { ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonComponent } from '../button/button.component';

/**
 * The success panel after a request or an order (demo `.panel.success`): a tick, the heading, «Номер: …», a note
 * and a primary button. The quote page uses it now; checkout (segment 14) reuses it with order texts.
 * Call `focusHeading()` after it renders so keyboard and screen-reader users land on the result.
 *
 * `<astex-confirmation-panel title="Запитването е прието" number="RQ-1234567" note="…" />`
 */
@Component({
  selector: 'astex-confirmation-panel',
  imports: [RouterLink, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="tick" aria-hidden="true">✓</span>
    <h2 #heading tabindex="-1">{{ title() }}</h2>
    <p>Номер: {{ number() }}</p>
    @if (note()) {
      <p>{{ note() }}</p>
    }
    <div class="actions">
      <a astexBtn [routerLink]="ctaLink()">{{ ctaLabel() }}</a>
      @if (secondaryLink()) {
        <a astexBtn="secondary" [routerLink]="secondaryLink()">{{ secondaryLabel() }}</a>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
      padding: 24px;
      background: #fff;
      border: 1px solid var(--line);
      border-top: 3px solid var(--success);
      border-radius: var(--radius);
    }
    .tick {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      margin-bottom: 12px;
      font-size: 24px;
      font-weight: 800;
      color: #fff;
      background: var(--success);
      border-radius: 50%;
    }
    h2 {
      margin: 0 0 10px;
      font-size: 30px;
    }
    h2:focus {
      outline: none;
    }
    p {
      margin: 0 0 10px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 8px;
    }
    @media (max-width: 760px) {
      :host {
        padding: 16px;
      }
    }
  `,
})
export class ConfirmationPanelComponent {
  readonly title = input.required<string>();
  readonly number = input.required<string>();
  readonly note = input('');
  readonly ctaLabel = input('Към началната страница');
  readonly ctaLink = input('/');
  /** An optional second, secondary button (the order confirmation links to the customer's orders). */
  readonly secondaryLabel = input('');
  readonly secondaryLink = input('');

  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  focusHeading(): void {
    this.heading().nativeElement.focus();
  }
}
