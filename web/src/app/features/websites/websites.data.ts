export type SiteType = 'card' | 'site' | 'shop' | 'other';

export interface WebsitePackage {
  name: string;
  tagline: string;
  bullets: readonly string[];
  /** Static text: it does not follow the VAT switch. */
  price: string;
  type: SiteType;
}

/** The three website packages (demo `websites.html`). */
export const WEBSITE_PACKAGES: readonly WebsitePackage[] = [
  {
    name: 'Визитка',
    tagline: 'до 5 страници',
    bullets: [
      'Начална, за нас, услуги, контакти',
      'Дизайн по вашето лого и цветове',
      'Изглед за телефон и компютър',
      'Форма за запитване и карта',
      'Домейн и хостинг за първата година',
    ],
    price: 'от 390 € без ДДС',
    type: 'card',
  },
  {
    name: 'Фирмен сайт',
    tagline: 'с администрация',
    bullets: [
      'Страници за услуги, проекти и новини',
      'Сами добавяте и променяте съдържание',
      'Втори език по желание',
      'Основна настройка за търсачки',
      'Обучение за работа със сайта',
      'Домейн и хостинг за първата година',
    ],
    price: 'от 890 € без ДДС',
    type: 'site',
  },
  {
    name: 'Онлайн магазин',
    tagline: 'с количка и плащания',
    bullets: [
      'Каталог с категории, филтри и търсене',
      'Количка, поръчки и известия по имейл',
      'Плащане с карта, по банков път и наложен платеж',
      'Връзка с куриери',
      'Общи условия и страници по изискванията',
      'Обучение и поддръжка след пускането',
    ],
    price: 'от 1 690 € без ДДС',
    type: 'shop',
  },
];

/** «Как протича». */
export const WEBSITE_STEPS: readonly { title: string; text: string }[] = [
  {
    title: 'Разговор и задание',
    text: 'Уточняваме целта, страниците и примерите, които ви харесват.',
  },
  {
    title: 'Оферта и дизайн',
    text: 'Получавате цена и срок, после проект на дизайна за одобрение.',
  },
  {
    title: 'Изработка',
    text: 'Правим сайта и качваме съдържанието на тестов адрес.',
  },
  {
    title: 'Пускане и обучение',
    text: 'Пускаме сайта на вашия домейн и показваме как се работи с него.',
  },
];

export const SITE_TYPE_OPTIONS: readonly { value: SiteType; label: string }[] = [
  { value: 'card', label: 'Визитка' },
  { value: 'site', label: 'Фирмен сайт' },
  { value: 'shop', label: 'Онлайн магазин' },
  { value: 'other', label: 'Друго или промяна по съществуващ сайт' },
];
