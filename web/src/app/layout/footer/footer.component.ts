import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SofiaClock } from '../../core/format/sofia-clock';
import { ContentStore } from '../../data/content.store';

interface FooterColumn {
  title: string;
  links: { label: string; path: string }[];
}

const COLUMNS: FooterColumn[] = [
  {
    title: 'За клиенти',
    links: [
      { label: 'Доставка и плащане', path: '/info/dostavka-i-plashtane' },
      { label: 'Гаранция и рекламации', path: '/info/garantsia-i-servis' },
      { label: 'Връщане на стока', path: '/info/vrashtane-na-stoka' },
      { label: 'Често задавани въпроси', path: '/info/chesto-zadavani-vaprosi' },
    ],
  },
  {
    title: 'За фирми',
    links: [
      { label: 'Поискай оферта', path: '/zapitvane' },
      { label: 'Готови пакети', path: '/paketi' },
      { label: 'Отстъпки за количество', path: '/info/otstapki-za-kolichestvo' },
      { label: 'Общи условия за фирмени клиенти', path: '/info/obshti-uslovia' },
    ],
  },
  {
    title: 'Услуги',
    links: [
      { label: 'Инсталация и настройка', path: '/info/uslugi-i-poddrazhka' },
      { label: 'Абонаментна поддръжка', path: '/info/uslugi-i-poddrazhka' },
      { label: 'Изработка на сайтове', path: '/izrabotka-na-saitove' },
      { label: 'Архивиране и сигурност', path: '/info/uslugi-i-poddrazhka' },
    ],
  },
  {
    title: 'Информация',
    links: [
      { label: 'За нас', path: '/info/za-nas' },
      { label: 'Контакти', path: '/info/kontakti' },
      { label: 'Политика за поверителност', path: '/info/poveritelnost' },
      { label: 'Бисквитки', path: '/info/biskvitki' },
    ],
  },
];

/** Demo footer: company column from the CMS (`shared.footer`), four link columns, then the legal base row. */
@Component({
  selector: 'astex-footer',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'on-dark' },
  template: `
    <div class="columns container">
      <div class="company" data-cms-group="shared.footer">
        <span class="brand">{{ brand() }}</span>
        <span>{{ company() }}</span>
        <span>ЕИК {{ eik() }}</span>
        <span>{{ address() }}</span>
        <span>{{ phone() }}</span>
        <span>{{ email() }}</span>
      </div>
      @for (column of columns; track column.title) {
        <nav class="column" [attr.aria-label]="column.title">
          <span class="title">{{ column.title }}</span>
          @for (link of column.links; track link.label) {
            <a [routerLink]="link.path">{{ link.label }}</a>
          }
        </nav>
      }
    </div>
    <div class="base">
      <div class="base-inner container">
        <div class="copyright">© {{ year }} {{ company() }}</div>
        <div class="base-links">
          <a routerLink="/info/obshti-uslovia">Общи условия</a>
          <a routerLink="/info/poveritelnost">Поверителност</a>
          <span>Цени в EUR (€)</span>
        </div>
      </div>
      @if (note()) {
        <div class="note container">{{ note() }}</div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      flex: none;
      background: var(--footer);
      color: #d5dbe4;
    }
    a {
      color: inherit;
    }
    .columns {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(210px, 100%), 1fr));
      gap: 28px 32px;
      padding-block: 44px 28px;
      font-size: 15px;
    }
    .company,
    .column {
      display: flex;
      flex-direction: column;
    }
    .company {
      gap: 6px;
    }
    .brand {
      margin-bottom: 8px;
      font-family: var(--font-condensed);
      font-weight: 800;
      font-size: 30px;
      line-height: 1;
      letter-spacing: 0.02em;
      color: #fff;
    }
    .title {
      margin-bottom: 4px;
      font-size: 14px;
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #fff;
    }
    .column a {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
    }
    .base {
      background: var(--footer-base);
      border-top: 1px solid #ffffff20;
    }
    .base-inner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding-block: 20px;
      font-size: 14px;
    }
    .copyright {
      font-weight: 600;
    }
    .base-links {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px 22px;
    }
    .base-links a {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
    }
    .base-links span {
      padding-left: 22px;
      color: #c5c6cf;
      border-left: 1px solid #ffffff30;
    }
    .note {
      padding-bottom: 16px;
      font-size: 12px;
      color: #aab4c3;
    }
  `,
})
export class FooterComponent {
  private readonly content = inject(ContentStore);
  protected readonly columns = COLUMNS;
  protected readonly year = SofiaClock.year();

  protected readonly brand = this.content.text('shared.brand');
  protected readonly company = this.content.text('shared.company');
  protected readonly eik = this.content.text('shared.eik');
  protected readonly address = this.content.text('shared.address');
  protected readonly phone = this.content.text('shared.phone');
  protected readonly email = this.content.text('shared.email');
  protected readonly note = this.content.text('shared.note');
}
