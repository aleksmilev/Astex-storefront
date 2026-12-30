import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { CheckoutApi, OrderConfirmation } from '../../core/api/checkout-api.service';
import { isBrowser } from '../../core/platform';
import { SessionStore } from '../../data/session.store';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { ConfirmationPanelComponent } from '../../shared/ui/confirmation-panel/confirmation-panel.component';
import { PanelComponent } from '../../shared/ui/panel/panel.component';
import { CheckoutStepsComponent } from '../customer/checkout-steps.component';
import { CustomerShellComponent } from '../customer/customer-shell.component';
import { lastOrderStore } from './checkout-storage';

export const NEUTRAL_TEXT = 'Поръчката е приета. Потвърждението е изпратено на имейла ви.';

/** The note under the number (rule 24). */
export function confirmationNote(email: string): string {
  return `Изпратихме потвърждение на ${email}. Ще се свържем с вас, за да потвърдим наличността и срока за доставка, и ще ви изпратим проформа фактура за плащане по банков път.`;
}

/**
 * `/porachka/potvardena`, client-rendered (rules 24–25). The order arrives in the router state from the checkout.
 * After a reload the number and token kept in `sessionStorage` fetch it again; with neither, or with an expired
 * token, only a neutral message shows, never anyone's order.
 */
@Component({
  selector: 'astex-confirmation-page',
  imports: [
    RouterLink,
    CustomerShellComponent,
    CheckoutStepsComponent,
    ConfirmationPanelComponent,
    PanelComponent,
    ButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-customer-shell title="Поръчка потвърдена">
      <astex-checkout-steps [current]="3" />
      @if (loading()) {
        <astex-panel aria-busy="true" class="skeleton"><span class="bar"></span></astex-panel>
      } @else if (order(); as o) {
        <astex-confirmation-panel
          title="Благодарим за поръчката!"
          [number]="o.number"
          [note]="note()"
          [secondaryLabel]="signedIn() ? 'Към моите поръчки' : ''"
          [secondaryLink]="signedIn() ? '/profil/porachki/' + o.number : ''"
        />
      } @else {
        <astex-panel class="neutral">
          <p>{{ neutral }}</p>
          <a astexBtn routerLink="/">Към началната страница</a>
        </astex-panel>
      }
    </astex-customer-shell>
  `,
  styles: `
    .skeleton .bar {
      display: block;
      width: 60%;
      height: 22px;
      background: #eceef2;
      border-radius: 4px;
    }
    .neutral {
      display: grid;
      justify-items: start;
      gap: 14px;
    }
    .neutral p {
      margin: 0;
    }
  `,
})
export class ConfirmationPage {
  private readonly api = inject(CheckoutApi);
  private readonly session = inject(SessionStore);
  private readonly injector = inject(Injector);
  private readonly browser = isBrowser();
  private readonly panel = viewChild(ConfirmationPanelComponent);

  protected readonly neutral = NEUTRAL_TEXT;
  protected readonly order = signal<OrderConfirmation | null>(null);
  protected readonly loading = signal(false);
  protected readonly signedIn = this.session.signedIn;
  protected readonly note = computed(() => confirmationNote(this.order()?.email ?? ''));

  constructor() {
    if (this.browser) void this.load();
  }

  private async load(): Promise<void> {
    const state = history.state as { order?: OrderConfirmation } | null;
    if (state?.order?.number) {
      this.show(state.order);
      return;
    }

    const last = lastOrderStore.load();
    if (!last) return;

    this.loading.set(true);
    try {
      this.show(await this.api.confirmation(last.token));
    } catch {
      // Expired or unknown token: the neutral message stays, and the stale pointer goes.
      lastOrderStore.clear();
    } finally {
      this.loading.set(false);
    }
  }

  private show(order: OrderConfirmation): void {
    this.order.set(order);
    afterNextRender(() => this.panel()?.focusHeading(), { injector: this.injector });
  }
}
