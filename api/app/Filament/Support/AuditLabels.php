<?php

namespace App\Filament\Support;

/** Bulgarian labels for the audit vocabulary (segment 02, rule 14). */
final class AuditLabels
{
    public const ACTIONS = [
        'login' => 'Вход',
        'logout' => 'Изход',
        'password' => 'Парола',
        'create' => 'Създаване',
        'update' => 'Редакция',
        'archive' => 'Архивиране',
        'restore' => 'Възстановяване',
        'duplicate' => 'Дублиране',
        'reorder' => 'Подредба',
        'status' => 'Статус',
        'delete' => 'Изтриване',
    ];

    public const ENTITY_TYPES = [
        'admin' => 'Акаунт',
        'admin_user' => 'Администратор',
        'product' => 'Продукт',
        'category' => 'Категория',
        'category_group' => 'Група категории',
        'pack' => 'Пакет',
        'home' => 'Начална страница',
        'content' => 'Текст на сайта',
        'info' => 'Информационна страница',
        'info_page' => 'Информационна страница',
        'order' => 'Поръчка',
        'inquiry' => 'Запитване',
        'newsletter_subscriber' => 'Абонат за бюлетина',
    ];

    public static function action(string $action): string
    {
        return self::ACTIONS[$action] ?? $action;
    }

    public static function entityType(string $type): string
    {
        return self::ENTITY_TYPES[$type] ?? $type;
    }
}
