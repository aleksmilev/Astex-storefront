import { ChangeDetectionStrategy, Component, afterNextRender, inject } from '@angular/core';
import { EditorBootstrapService } from './core/editor/editor-bootstrap.service';
import { BasketStore } from './data/basket.store';
import { SessionStore } from './data/session.store';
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
    const session = inject(SessionStore);
    const editor = inject(EditorBootstrapService);
    afterNextRender(() => {
      void baskets.load();
      // Who is signed in is personal too: asked after hydration, never during SSR.
      void session.init();
      // The visual editor loads for a signed-in admin only (segment 15); everybody else just gets `admin: null`.
      void editor.start();
    });
  }
}
