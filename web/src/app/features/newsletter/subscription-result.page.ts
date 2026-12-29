import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BreadcrumbComponent } from '../../shared/ui/breadcrumb/breadcrumb.component';
import { ButtonComponent } from '../../shared/ui/button/button.component';

const TEXTS = {
  confirmed: {
    title: 'Абонаментът е потвърден',
    text: 'Ще получавате оферти и нови цени по имейл.',
  },
  unsubscribed: {
    title: 'Абонаментът е прекратен',
    text: 'Няма да получавате повече имейли от бюлетина.',
  },
  invalid: {
    title: 'Връзката е невалидна или изтекла',
    text: 'Опитайте да се абонирате отново от формата в долната част на сайта.',
  },
} as const;

/** `/abonament?status=confirmed|unsubscribed|invalid`: where the links in the newsletter email land (client render). */
@Component({
  selector: 'astex-subscription-result-page',
  imports: [RouterLink, BreadcrumbComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container page">
      <astex-breadcrumb [items]="[{ label: 'Абонамент' }]" />
      <h1>{{ view().title }}</h1>
      <p>{{ view().text }}</p>
      <a astexBtn routerLink="/">Към началната страница</a>
    </div>
  `,
  styles: `
    .page {
      padding-block: 28px 56px;
    }
    h1 {
      margin: 12px 0 12px;
      font-size: 44px;
    }
    p {
      margin: 0 0 24px;
      color: var(--muted);
    }
    @media (max-width: 760px) {
      .page {
        padding-block: 18px 36px;
      }
      h1 {
        font-size: 34px;
      }
    }
  `,
})
export class SubscriptionResultPage {
  /** The `status` query parameter (component input binding). */
  readonly status = input<string | undefined>();

  protected readonly view = computed(() => {
    const status = this.status();
    return status === 'confirmed' || status === 'unsubscribed' ? TEXTS[status] : TEXTS.invalid;
  });
}
