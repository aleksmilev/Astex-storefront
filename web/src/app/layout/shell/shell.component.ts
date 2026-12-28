import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastOutletComponent } from '../../shared/ui/toast-outlet/toast-outlet.component';

/** Page frame. Header and footer are placeholders until segment 08. */
@Component({
  selector: 'astex-shell',
  imports: [RouterOutlet, ToastOutletComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="site-header" data-slot="header"></header>
    <main id="main" tabindex="-1"><router-outlet /></main>
    <footer class="site-footer" data-slot="footer"></footer>
    <astex-toast-outlet />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100dvh;
    }
    main {
      flex: 1;
      outline: none;
    }
  `,
})
export class ShellComponent {}
