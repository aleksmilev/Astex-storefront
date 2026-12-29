import { ChangeDetectionStrategy, Component, afterNextRender, inject } from '@angular/core';
import { BasketStore } from './data/basket.store';
import { ShellComponent } from './layout/shell/shell.component';
import { SkipLinkComponent } from './shared/ui/skip-link/skip-link.component';

@Component({
  imports: [SkipLinkComponent, ShellComponent],
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-skip-link />
    <astex-shell />
  `,
})
export class App {
  constructor() {
    // Baskets are personal: fetched in the browser only, after hydration. SSR renders them empty.
    const baskets = inject(BasketStore);
    afterNextRender(() => void baskets.load());
  }
}
