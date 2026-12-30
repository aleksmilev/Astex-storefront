<?php

/*
 * Shop rules. Money is integer EUR cents, excluding VAT. See general plan sections 4.1 and 5.
 */
return [

    'currency' => 'EUR',

    // VAT rate in basis points (2000 = 20 %).
    'vat_rate_bp' => 2000,

    // Quantity discount per cart line: [min quantity, discount in basis points], highest tier first.
    'quantity_tiers' => [[10, 500], [5, 300]],

    // Flat delivery fee in cents, excluding VAT. Pickup is free.
    'shipping_cents' => 590,

    // Business dates (promotions, filters, "today") use this zone. Timestamps are stored in UTC.
    'business_timezone' => 'Europe/Sofia',

    'order_prefix' => 'AX-',
    'inquiry_prefix' => 'RQ-',

    'notify_email' => env('SHOP_NOTIFY_EMAIL'),

    // Public forms (newsletter, inquiries, contact) per IP. The defaults are the production limits; only the local
    // prod-like stack raises them so the e2e suite can submit many forms from one address.
    'public_forms_per_minute' => (int) env('PUBLIC_FORMS_PER_MINUTE', 5),
    'public_forms_per_day' => (int) env('PUBLIC_FORMS_PER_DAY', 30),

    // Guest basket owner cookie (httpOnly, encrypted). Guest baskets idle for longer than `basket_prune_days` are deleted.
    'guest_cookie' => ['name' => 'astex_guest', 'days' => 180],
    'basket_prune_days' => 90,

];
