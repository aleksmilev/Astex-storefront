import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

/** Page title format: "Astex – {route title}". Pages can refine it later (SEO, segment 16). */
@Injectable({ providedIn: 'root' })
export class AstexTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const page = this.buildTitle(snapshot);
    this.title.setTitle(page ? `Astex – ${page}` : 'Astex');
  }
}
