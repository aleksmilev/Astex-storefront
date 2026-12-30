import { ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';
import { BreadcrumbComponent, Crumb } from '../../shared/ui/breadcrumb/breadcrumb.component';

/**
 * Demo `customerShell`: breadcrumb "Начало › {title}", the page head (`h1`, optional description, optional right-side
 * action) and the projected body. Used by the cart, favorites, profile and checkout pages.
 *
 * `<astex-customer-shell title="Количка" description="…"><a customerAction …/> … body …</astex-customer-shell>`
 */
@Component({
  selector: 'astex-customer-shell',
  imports: [BreadcrumbComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container customer-shell">
      <astex-breadcrumb [items]="crumbs() ?? [{ label: title() }]" />
      <div class="customer-page-head">
        <div>
          <h1 #heading tabindex="-1">{{ title() }}</h1>
          @if (description()) {
            <p>{{ description() }}</p>
          }
        </div>
        <ng-content select="[customerAction]" />
      </div>
      <ng-content />
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .customer-shell {
      min-height: 440px;
      padding-top: 24px;
      padding-bottom: 64px;
    }
    .customer-page-head {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 20px;
      margin: 0 0 28px;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 42px;
    }
    h1:focus {
      outline: none;
    }
    p {
      margin: 0;
      color: var(--muted);
      font-size: 16px;
    }
    .customer-page-head > ::ng-deep [customerAction] {
      flex: none;
    }
    @media (max-width: 650px) {
      .customer-shell {
        padding-top: 18px;
        padding-bottom: 40px;
      }
      .customer-page-head {
        flex-direction: column;
        align-items: flex-start;
        gap: 12px;
        margin-bottom: 20px;
      }
      h1 {
        font-size: 34px;
      }
      .customer-page-head > ::ng-deep [customerAction] {
        flex: auto;
      }
    }
  `,
})
export class CustomerShellComponent {
  /** Replaces the default trail «Начало › {title}» (the order detail adds a third level). */
  readonly crumbs = input<Crumb[] | null>(null);
  readonly title = input.required<string>();
  readonly description = input('');

  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  /** The fallback focus target after the last row or card is removed. */
  focusHeading(): void {
    this.heading().nativeElement.focus();
  }
}
