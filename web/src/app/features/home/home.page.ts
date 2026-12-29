import { ChangeDetectionStrategy, Component, inject, input, OnInit } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { HomeData } from './home.model';
import { HeroRowComponent } from './sections/hero-row.component';
import { HowComponent } from './sections/how.component';
import { InfoPromosComponent } from './sections/info-promos.component';
import { PacksSectionComponent } from './sections/packs-section.component';
import { ProductsSectionComponent } from './sections/products-section.component';
import { StripComponent } from './sections/strip.component';

export const HOME_DESCRIPTION =
  'ИТ оборудване, софтуер и услуги за фирми – цени без ДДС, отстъпки за количество и фактура за всяка поръчка.';

/**
 * The home page. `data` comes from the route resolver (`GET /api/home`); the sections render in the
 * admin-defined order and hidden ones are skipped. The title comes from the route ("Astex – Начална страница").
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
export class HomePage implements OnInit {
  /** Bound from the route's `home` resolver result (null when the API call failed). */
  readonly data = input<HomeData | null>(null, { alias: 'home' });
  private readonly meta = inject(Meta);

  ngOnInit(): void {
    this.meta.updateTag({ name: 'description', content: HOME_DESCRIPTION });
  }
}
