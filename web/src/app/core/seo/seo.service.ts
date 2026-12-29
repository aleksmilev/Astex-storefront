import { Injectable, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';

/** Meta tags a page sets after its data has loaded. Each call replaces the previous tag (no duplicates). */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly meta = inject(Meta);

  setDescription(text: string): void {
    this.meta.updateTag({ name: 'description', content: text });
  }
}
