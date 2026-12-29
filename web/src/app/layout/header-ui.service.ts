import { Injectable, signal } from '@angular/core';

export type PopoverKind = 'cart' | 'favorites' | 'account';

/**
 * Open/closed state shared by the mega menu and the header popover, so opening one closes the other.
 * The popover body and positioning live in `HeaderPopoverService` (task 08.4), which uses `popover` here.
 */
@Injectable({ providedIn: 'root' })
export class HeaderUiService {
  readonly menuOpen = signal(false);
  readonly popover = signal<{ kind: PopoverKind; anchor: HTMLElement } | null>(null);

  openMenu(): void {
    this.popover.set(null);
    this.menuOpen.set(true);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  toggleMenu(): void {
    if (this.menuOpen()) this.closeMenu();
    else this.openMenu();
  }

  openPopover(kind: PopoverKind, anchor: HTMLElement): void {
    this.menuOpen.set(false);
    this.popover.set({ kind, anchor });
  }

  closePopover(): void {
    this.popover.set(null);
  }
}
