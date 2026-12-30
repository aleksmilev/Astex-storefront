import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { SeoService } from '../../core/seo/seo.service';
import { BasketStore } from '../../data/basket.store';
import { ConfirmationPanelComponent } from '../../shared/ui/confirmation-panel/confirmation-panel.component';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { PanelComponent } from '../../shared/ui/panel/panel.component';
import { CustomerShellComponent } from '../customer/customer-shell.component';
import { QuoteFormComponent } from './quote-form.component';
import { QuoteListComponent } from './quote-list.component';
import { QuoteSummaryComponent } from './quote-summary.component';

/**
 * `/zapitvane`, client-rendered and `noindex`: the quote list, the request form and the indicative totals
 * (demo `quote.html`). After a successful submit the page swaps its content for the confirmation panel and
 * reloads the baskets (the server emptied the quote list). The title stays «Запитване за оферта».
 */
@Component({
  selector: 'astex-quote-page',
  imports: [
    CustomerShellComponent,
    PanelComponent,
    ButtonComponent,
    ConfirmationPanelComponent,
    QuoteListComponent,
    QuoteFormComponent,
    QuoteSummaryComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-customer-shell title="Запитване за оферта">
      @if (confirmedNumber(); as number) {
        <astex-confirmation-panel
          title="Запитването е прието"
          [number]="number"
          note="Ще се свържем с вас до 1 работен ден."
        />
      } @else {
        @switch (status()) {
          @case ('loading') {
            <astex-panel aria-busy="true" class="skeleton">
              <span class="bar"></span><span class="bar wide"></span><span class="bar"></span>
            </astex-panel>
          }
          @case ('error') {
            <astex-panel class="error" role="alert">
              <p>Списъкът не може да бъде зареден. Опитайте отново.</p>
              <button astexBtn type="button" (click)="retry()">Опитай отново</button>
            </astex-panel>
          }
          @default {
            <div class="split">
              <div class="main">
                <astex-quote-list />
                <astex-quote-form [hasItems]="hasItems()" (submitted)="onSubmitted($event)" />
              </div>
              <astex-quote-summary [totals]="totals()" />
            </div>
          }
        }
      }
    </astex-customer-shell>
  `,
  styles: `
    .split {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(270px, 340px);
      gap: 20px;
      align-items: start;
    }
    .main {
      display: grid;
      gap: 20px;
      min-width: 0;
    }
    .skeleton {
      display: grid;
      gap: 18px;
    }
    .bar {
      display: block;
      width: 60%;
      height: 22px;
      background: #eceef2;
      border-radius: 4px;
    }
    .bar.wide {
      width: 100%;
      height: 70px;
    }
    .error {
      display: grid;
      justify-items: start;
      gap: 14px;
    }
    .error p {
      margin: 0;
    }
    @media (max-width: 760px) {
      .split {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class QuotePage {
  private readonly basket = inject(BasketStore);
  private readonly seo = inject(SeoService);
  private readonly injector = inject(Injector);
  private readonly retrying = signal(false);
  private readonly confirmation = viewChild(ConfirmationPanelComponent);

  protected readonly confirmedNumber = signal<string | null>(null);
  protected readonly totals = computed(() => this.basket.quote().totals);

  /** At least one line the server will send: the message is then optional. */
  protected readonly hasItems = computed(() => this.basket.quoteLines().some((l) => l.available));

  protected readonly status = computed<'loading' | 'error' | 'ready'>(() => {
    if (this.retrying() || !this.basket.loaded()) return 'loading';
    return this.basket.loadFailed() ? 'error' : 'ready';
  });

  constructor() {
    this.seo.setRobots('noindex');
    inject(DestroyRef).onDestroy(() => this.seo.setRobots(null));
  }

  protected onSubmitted(number: string): void {
    this.confirmedNumber.set(number);
    // The server emptied the quote list: refresh the badge and the store.
    void this.basket.reload();
    afterNextRender(() => this.confirmation()?.focusHeading(), { injector: this.injector });
  }

  protected async retry(): Promise<void> {
    this.retrying.set(true);
    try {
      await this.basket.load();
    } finally {
      this.retrying.set(false);
    }
  }
}
