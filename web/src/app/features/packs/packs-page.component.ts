import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { breadcrumbLd } from '../../core/seo/json-ld';
import { SeoService } from '../../core/seo/seo.service';
import { Pack } from '../../data/pack.model';
import { PackCardComponent } from '../../shared/product/pack-card.component';
import { PanelComponent } from '../../shared/ui/panel/panel.component';
import { CustomerShellComponent } from '../customer/customer-shell.component';

export const PACKS_INTRO =
  'Цялостни решения за 5, 10 или 20 работни места. Цените се уточняват според нуждите на вашия бизнес.';

/**
 * `/paketi`, server-rendered: the visible packs as cards. The card's button adds the pack to the quote list and
 * opens `/zapitvane` (see `PackCardComponent`). The packs come from the route resolver; the title from the route.
 */
@Component({
  selector: 'astex-packs-page',
  imports: [CustomerShellComponent, PackCardComponent, PanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-customer-shell title="Готови офис пакети" [description]="intro">
      @if (packs().length > 0) {
        <div class="tiles">
          @for (pack of packs(); track pack.id) {
            <astex-pack-card [pack]="pack" />
          }
        </div>
      } @else {
        <astex-panel><p>В момента няма налични пакети.</p></astex-panel>
      }
    </astex-customer-shell>
  `,
  styles: `
    .tiles {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
      gap: 20px;
    }
    p {
      margin: 0;
    }
  `,
})
export class PacksPage {
  protected readonly intro = PACKS_INTRO;
  protected readonly packs = toSignal(
    inject(ActivatedRoute).data.pipe(map((d) => d['packs'] as Pack[])),
    { initialValue: [] as Pack[] },
  );

  constructor() {
    const seo = inject(SeoService);
    seo.set({ description: PACKS_INTRO, canonicalPath: '/paketi' });
    seo.setJsonLd(
      'breadcrumb',
      breadcrumbLd(seo.origin(), [{ name: 'Готови офис пакети' }], '/paketi'),
    );
    inject(DestroyRef).onDestroy(() => seo.setJsonLd('breadcrumb', null));
  }
}
