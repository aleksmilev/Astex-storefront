import { Directive, HostListener, inject } from '@angular/core';
import { Router } from '@angular/router';

/**
 * On a container with `[innerHTML]`: clicks on site-relative links (`a[href^="/"]`) go through the router
 * instead of reloading the page. Modifier keys, middle clicks, `target` and `download` keep the browser default.
 */
@Directive({ selector: '[astexInfoContentLinks]' })
export class InfoContentLinksDirective {
  private readonly router = inject(Router);

  @HostListener('click', ['$event'])
  onClick(event: MouseEvent): void {
    if (event.defaultPrevented || event.button !== 0) {
      return;
    }
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }
    const target = event.target;
    const link = target instanceof Element ? target.closest('a[href^="/"]') : null;
    if (!link || link.hasAttribute('download')) {
      return;
    }
    const blank = link.getAttribute('target');
    const href = link.getAttribute('href');
    if (!href || href.startsWith('//') || (blank && blank !== '_self')) {
      return;
    }
    event.preventDefault();
    void this.router.navigateByUrl(href);
  }
}
