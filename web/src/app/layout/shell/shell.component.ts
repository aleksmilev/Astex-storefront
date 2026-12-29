import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { ToastOutletComponent } from '../../shared/ui/toast-outlet/toast-outlet.component';
import { FooterComponent } from '../footer/footer.component';
import { HeaderComponent } from '../header/header.component';
import { HeaderPopoverComponent } from '../header-popover/header-popover.component';
import { NavComponent } from '../nav/nav.component';
import { NewsletterBandComponent } from '../newsletter-band/newsletter-band.component';
import { TopBarComponent } from '../top-bar/top-bar.component';

/** True when the deepest active route sets `data: { hideNewsletter: true }` (cart, account, checkout ...). */
export function hidesNewsletter(root: ActivatedRouteSnapshot): boolean {
  let hide = false;
  for (let route: ActivatedRouteSnapshot | null = root; route; route = route.firstChild) {
    const flag = route.data['hideNewsletter'];
    if (typeof flag === 'boolean') {
      hide = flag;
    }
  }
  return hide;
}

/**
 * Page frame: top bar, header, nav, `<main id="main-content">`, newsletter band, footer and the toast outlet.
 */
@Component({
  selector: 'astex-shell',
  imports: [
    RouterOutlet,
    ToastOutletComponent,
    TopBarComponent,
    HeaderComponent,
    NavComponent,
    HeaderPopoverComponent,
    NewsletterBandComponent,
    FooterComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-top-bar />
    <astex-header />
    <astex-nav />
    <astex-header-popover />
    <main id="main-content" tabindex="-1"><router-outlet /></main>
    @if (!hideNewsletter()) {
      <astex-newsletter-band />
    }
    <astex-footer />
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
export class ShellComponent {
  private readonly router = inject(Router);

  protected readonly hideNewsletter = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => hidesNewsletter(this.router.routerState.snapshot.root)),
    ),
    { initialValue: hidesNewsletter(this.router.routerState.snapshot.root) },
  );
}
