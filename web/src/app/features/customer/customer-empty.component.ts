import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';

/** Demo `customerEmpty`: icon tile, title, text and a call-to-action (default «Разгледай каталога» → /katalog). */
@Component({
  selector: 'astex-customer-empty',
  imports: [EmptyStateComponent, ButtonComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-empty-state [icon]="icon()" [title]="title()" [text]="text()">
      <a astexBtn [routerLink]="ctaLink()">{{ ctaLabel() }}</a>
    </astex-empty-state>
  `,
  styles: `
    :host {
      display: block;
    }
  `,
})
export class CustomerEmptyComponent {
  readonly icon = input('cart');
  readonly title = input.required<string>();
  readonly text = input('');
  readonly ctaLabel = input('Разгледай каталога');
  readonly ctaLink = input('/katalog');
}
