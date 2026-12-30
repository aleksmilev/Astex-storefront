<?php

/*
 * Content registry (segment 06): every editable site text and image, with label, type, limit and default.
 * Port of demo/cms-registry.js; defaults come from demo/index.html except where the plan changes them
 * (general plan §9). Overrides live in `content_entries`, and only values that differ from these defaults.
 *
 * Field: ['key', 'label', 'type' => text|long|tel|email|url, 'max', 'default'].
 * Heading: ['heading' => '…']. Image slot: ['key', 'label', 'default' => ['asset', 'alt']].
 * A group's `page` is null (shared on every page), 'home' or 'info.contact'.
 */

$field = fn (string $key, string $label, int $max, string $default, string $type = 'text') => compact('key', 'label', 'type', 'max', 'default');

$groups = [];

$links = [
    1 => ['За фирми', '/info/kak-rabotim'],
    2 => ['Доставка и плащане', '/info/dostavka-i-plashtane'],
    3 => ['Гаранция и сервиз', '/info/garantsia-i-servis'],
    4 => ['Контакти', '/info/kontakti'],
];

$topbar = [
    $field('shared.phone', 'Телефон', 20, '+359 2 000 00 00', 'tel'),
    $field('shared.hours', 'Работно време', 60, 'Пон–Пет: 09:00 – 18:00'),
    $field('shared.email', 'Имейл', 80, 'office@astex.example', 'email'),
];
foreach ($links as $k => [$text, $href]) {
    $topbar[] = ['heading' => "Връзка $k"];
    $topbar[] = $field("shared.link$k", 'Текст', 40, $text);
    $topbar[] = $field("shared.link$k.href", 'Адрес', 200, $href, 'url');
}

$groups[] = ['id' => 'shared.topbar', 'title' => 'Горна лента', 'page' => null, 'fields' => $topbar];

$groups[] = ['id' => 'shared.brand', 'title' => 'Лого', 'page' => null, 'fields' => [
    $field('shared.brand', 'Име на сайта', 30, 'ASTEX'),
    $field('shared.tagline', 'Подзаглавие на логото', 40, 'ИТ за бизнеса'),
]];

$groups[] = ['id' => 'shared.footer', 'title' => 'Контакти', 'page' => null, 'fields' => [
    $field('shared.company', 'Фирма', 80, 'Астекс Технолоджис ЕООД'),
    // Only the number; the storefront adds the "ЕИК" prefix.
    $field('shared.eik', 'ЕИК', 40, '000000000'),
    $field('shared.address', 'Адрес', 120, 'София, Бизнес парк, сграда 7'),
    // Shared with the top bar: one stored value, two places.
    $field('shared.phone', 'Телефон', 20, '+359 2 000 00 00', 'tel'),
    $field('shared.email', 'Имейл', 80, 'office@astex.example', 'email'),
    $field('shared.note', 'Бележка в долната част', 300, 'Цените и наличностите се потвърждават при обработката на всяка поръчка.', 'long'),
]];

$groups[] = [
    'id' => 'home.hero', 'title' => 'Основен банер', 'page' => 'home',
    'fields' => [
        $field('home.hero.title', 'Заглавие', 120, "Техника за работа.\nИ за всеки ден.", 'long'),
        $field('home.hero.lead', 'Описание', 600, 'Лаптопи, компютри, софтуер и оборудване за дома и офиса. Подберете сами или поискайте индивидуална оферта за вашия екип.', 'long'),
        $field('home.hero.cta', 'Текст на бутона', 60, 'Разгледай продуктите'),
        $field('home.hero.cta2', 'Текст на втората връзка', 60, 'Поискай оферта'),
        $field('home.hero.note', 'Бележка под бутоните', 120, 'Фактура за всяка поръчка · Отстъпки за количество'),
    ],
    'images' => [
        ['key' => 'home.hero', 'label' => 'Снимка на банера', 'default' => ['asset' => 'hero.webp', 'alt' => 'Модерно работно пространство с лаптоп и монитор']],
    ],
];

$strip = [
    1 => ['Оферта за фирми', 'Цени без ДДС и отстъпки за количество'],
    2 => ['Фактура за всяка поръчка', 'Плащане по банков път'],
    3 => ['Доставка до офиса', '1–3 работни дни · от 5,90 €'],
    4 => ['Гаранция и сервиз', 'Съдействие при рекламация'],
    5 => ['ИТ поддръжка', 'Инсталация и абонаментна помощ'],
];
$stripFields = [];
foreach ($strip as $k => [$title, $desc]) {
    $stripFields[] = ['heading' => "Предимство $k"];
    $stripFields[] = $field("home.strip.$k.t", 'Заглавие', 60, $title);
    $stripFields[] = $field("home.strip.$k.d", 'Описание', 120, $desc);
}
$groups[] = ['id' => 'home.strip', 'title' => 'Предимства', 'page' => 'home', 'fields' => $stripFields];

$groups[] = ['id' => 'home.top', 'title' => 'Заглавна лента: Топ продукти', 'page' => 'home', 'fields' => [
    $field('home.top.title', 'Заглавие', 60, 'Топ продукти за офиса'),
    $field('home.top.link', 'Текст на връзката', 60, 'Виж всички продукти'),
]];

$infoBlocks = [
    0 => ['Софтуер и лицензи', 'Microsoft 365, антивирус и архивиране', 'Лицензи с фактура и помощ при активиране и настройка.', 'Към лицензите', 'software.webp', 'Софтуер и лицензи'],
    1 => ['Услуги и поддръжка', 'ИТ поддръжка и изработка на сайтове', 'Абонаментна помощ на място и от разстояние, фирмени сайтове и онлайн магазини.', 'Виж услугите', 'server.webp', 'Услуги и поддръжка'],
];
foreach ($infoBlocks as $k => [$eyebrow, $title, $text, $cta, $asset, $alt]) {
    $groups[] = [
        'id' => "home.info.$k", 'title' => 'Информационен блок '.($k + 1), 'page' => 'home',
        'fields' => [
            $field("home.info.$k.eyebrow", 'Надпис', 60, $eyebrow),
            $field("home.info.$k.title", 'Заглавие', 80, $title),
            $field("home.info.$k.text", 'Описание', 200, $text, 'long'),
            $field("home.info.$k.cta", 'Текст на бутона', 40, $cta),
        ],
        'images' => [
            ['key' => "home.info.$k", 'label' => 'Снимка на блока', 'default' => ['asset' => $asset, 'alt' => $alt]],
        ],
    ];
}

$groups[] = ['id' => 'home.packs', 'title' => 'Заглавна лента: Готови пакети', 'page' => 'home', 'fields' => [
    $field('home.packs.title', 'Заглавие', 60, 'Готови пакети за офис'),
    $field('home.packs.note', 'Поясняващ текст', 100, 'Съставът се променя според нуждите ви'),
]];

$groups[] = ['id' => 'home.promo', 'title' => 'Заглавна лента: Промоции', 'page' => 'home', 'fields' => [
    $field('home.promo.title', 'Заглавие', 60, 'Промоции'),
    $field('home.promo.link', 'Текст на връзката', 60, 'Виж всички промоции'),
]];

$how = [
    1 => ['Изпращате запитване', 'Добавяте продукти в запитването или ни пращате списък по имейл.'],
    2 => ['Получавате оферта', 'С цени без ДДС, срок за доставка и отстъпка според количеството.'],
    3 => ['Потвърждавате и плащате', 'По банков път срещу фактура.'],
    4 => ['Доставка и настройка', 'До офиса, с инсталация при нужда.'],
];
$howFields = [$field('home.how.title', 'Заглавие', 60, 'Как работим с фирми')];
foreach ($how as $k => [$title, $desc]) {
    $howFields[] = ['heading' => "Стъпка $k"];
    $howFields[] = $field("home.how.$k.t", 'Заглавие', 60, $title);
    $howFields[] = $field("home.how.$k.d", 'Описание', 200, $desc, 'long');
}
$groups[] = ['id' => 'home.how', 'title' => 'Как работим с фирми', 'page' => 'home', 'fields' => $howFields];

// New group (segment 06, rule 9): the contact grid on the info page `kontakti` renders from content keys.
$groups[] = ['id' => 'info.contact', 'title' => 'Контакти: поддръжка', 'page' => 'info.contact', 'fields' => [
    $field('info.contact.support_email', 'Имейл за поддръжка', 80, 'support@astex.example', 'email'),
    $field('info.contact.support_hours', 'Работно време на поддръжката', 60, 'Понеделник – петък, 09:00–18:00'),
    $field('info.contact.address_note', 'Бележка към адреса', 120, 'С предварително уговорена среща'),
]];

return [

    'groups' => $groups,

    // Where the defaults of image slots are stored on the public disk (copied from database/seeders/assets).
    'default_images_dir' => 'content/defaults',

    // Home page sections in their default order, with the labels of HOME_SECTIONS in the demo.
    'home_sections' => [
        'hero' => 'Основен банер',
        'strip' => 'Предимства',
        'top' => 'Топ продукти за офиса',
        'info' => 'Информационни блокове',
        'packs' => 'Готови пакети',
        'promo' => 'Промоции',
        'how' => 'Как работим с фирми',
    ],

];
