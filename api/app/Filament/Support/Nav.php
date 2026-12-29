<?php

namespace App\Filament\Support;

/**
 * Navigation groups and sort numbers, in the order of the demo's admin tabs (demo/admin/manage.html).
 * Every admin resource/page takes its group and sort from here.
 */
final class Nav
{
    public const GROUP_SHOP = 'Магазин';

    public const GROUP_ADMIN = 'Администрация';

    public const PRODUCTS = 10;

    public const CATEGORIES = 20;

    public const HOME = 30;

    public const INFO_PAGES = 34;

    public const SITE_TEXTS = 36;

    public const PROMOTIONS = 40;

    public const PACKS = 50;

    public const ORDERS = 60;

    public const INQUIRIES = 70;

    public const NEWSLETTER = 80;

    public const ADMINS = 110;

    public const AUDIT_LOG = 120;

    public const MY_ACCOUNT = 130;
}
