import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';

/** Page title format: "Astex – {page}". Pages whose title depends on data (info, product) call `set()`. */
@Injectable({ providedIn: 'root' })
export class PageTitleService {
  private readonly title = inject(Title);

  set(page: string): void {
    this.title.setTitle(page ? `Astex – ${page}` : 'Astex');
  }
}
