import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { SeoService } from '../seo/seo.service';

/** Page title format: "Astex – {route title}". Pages with data-driven titles set them through the route `title` resolver. */
@Injectable({ providedIn: 'root' })
export class AstexTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly seo = inject(SeoService);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const page = this.buildTitle(snapshot);
    this.title.setTitle(page ? `Astex – ${page}` : 'Astex');
    // The router calls this after NavigationEnd: bring og:title in line with the new document title.
    this.seo.syncOgTitle();
  }
}
