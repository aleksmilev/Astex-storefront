import { Injectable, computed, inject } from '@angular/core';
import { HeaderUiService, PopoverKind } from '../header-ui.service';

/** Opens, toggles and closes the header popover. The state lives in `HeaderUiService` (shared with the menu). */
@Injectable({ providedIn: 'root' })
export class HeaderPopoverService {
  private readonly ui = inject(HeaderUiService);

  readonly kind = computed(() => this.ui.popover()?.kind ?? null);
  readonly anchor = computed(() => this.ui.popover()?.anchor ?? null);

  open(kind: PopoverKind, anchor: HTMLElement): void {
    this.ui.openPopover(kind, anchor);
  }

  /** The same action again closes the popover (and returns focus to the action). */
  toggle(kind: PopoverKind, anchor: HTMLElement): void {
    if (this.anchor() === anchor) this.close(true);
    else this.open(kind, anchor);
  }

  close(restoreFocus = false): void {
    const anchor = this.anchor();
    this.ui.closePopover();
    if (restoreFocus) anchor?.focus();
  }
}
