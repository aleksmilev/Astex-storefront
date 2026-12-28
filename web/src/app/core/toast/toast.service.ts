import { Injectable, signal } from '@angular/core';
import { isBrowser } from '../platform';

const DISMISS_MS = 3000;

/** One toast at a time: a new `show()` replaces the current one. Auto-dismissed after 3 s (browser only). */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly browser = isBrowser();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly current = signal<string | null>(null);

  readonly message = this.current.asReadonly();

  show(text: string): void {
    if (this.timer) clearTimeout(this.timer);
    this.current.set(text);
    if (this.browser) {
      this.timer = setTimeout(() => this.dismiss(), DISMISS_MS);
    }
  }

  dismiss(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.current.set(null);
  }
}
