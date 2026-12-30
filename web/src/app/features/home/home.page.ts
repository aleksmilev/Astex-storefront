import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { SeoService } from '../../core/seo/seo.service';
import { metaText } from '../../core/seo/seo-text';
import { ContentStore } from '../../data/content.store';
import { HomeData } from './home.model';
import { HeroRowComponent } from './sections/hero-row.component';
import { HowComponent } from './sections/how.component';
import { InfoPromosComponent } from './sections/info-promos.component';
import { PacksSectionComponent } from './sections/packs-section.component';
import { ProductsSectionComponent } from './sections/products-section.component';
import { StripComponent } from './sections/strip.component';

/**
 * The home page. `data` comes from the route resolver (`GET /api/home`); the sections render in the
 * admin-defined order and hidden ones are skipped. The title comes from the route; the meta description is the hero lead (rule 2 of segment 16).
 */
@Component({
  selector: 'astex-home-page',
  imports: [
    HeroRowComponent,
    StripComponent,
    ProductsSectionComponent,
    InfoPromosComponent,
    PacksSectionComponent,
    HowComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (data(); as home) {
      @for (section of home.sections; track section.key) {
        @if (section.visible) {
          @switch (section.key) {
            @case ('hero') {
              <astex-hero-row />
            }
            @case ('strip') {
              <astex-strip />
            }
            @case ('top') {
              <astex-products-section group="home.top" path="/katalog" [cards]="home.featured" />
            }
            @case ('info') {
              <astex-info-promos />
            }
            @case ('packs') {
              <astex-packs-section [packs]="home.packs" />
            }
            @case ('promo') {
              <astex-products-section group="home.promo" path="/promotsii" [cards]="home.popular" />
            }
            @case ('how') {
              <astex-how />
            }
          }
        }
      }
    }
  `,
})
export class HomePage {
  /** Bound from the route's `home` resolver result (null when the API call failed). */
  readonly data = input<HomeData | null>(null, { alias: 'home' });
  private readonly seo = inject(SeoService);
  private readonly lead = inject(ContentStore).text('home.hero.lead');

  constructor() {
    effect(() => this.seo.set({ description: metaText(this.lead()) || null, canonicalPath: '/' }));
  }
}
