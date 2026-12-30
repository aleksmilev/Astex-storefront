<?php

namespace App\Support;

use App\Enums\OrderEventType;
use App\Enums\OrderStatus;
use App\Models\OrderEvent;

/** The text of one order history line in the admin: «30.12.26, 17:05 · Име · Нова → Потвърдена». */
final class OrderEventText
{
    /** The part after the time and the name. */
    public static function for(OrderEvent $event): string
    {
        return match ($event->type) {
            OrderEventType::Status => filled($event->from)
                ? self::label($event->from).' → '.self::label($event->to)
                : self::label($event->to),
            OrderEventType::Shipment => 'Пратка: '.(filled($event->to) ? $event->to : '—'),
            OrderEventType::Note, OrderEventType::Payment => (string) $event->to,
        };
    }

    /** The whole line. */
    public static function line(OrderEvent $event): string
    {
        return SofiaDate::format($event->created_at).' · '.$event->by_name.' · '.self::for($event);
    }

    private static function label(?string $code): string
    {
        return filled($code) ? (OrderStatus::tryFrom($code)?->label() ?? $code) : '';
    }
}
