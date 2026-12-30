<?php

namespace App\Enums;

/** Processing state of an order. Any status can be set to any other (demo: no transition rules). */
enum OrderStatus: string
{
    case Placed = 'placed';
    case Confirmed = 'confirmed';
    case Processing = 'processing';
    case Shipped = 'shipped';
    case Delivered = 'delivered';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Placed => 'Нова',
            self::Confirmed => 'Потвърдена',
            self::Processing => 'В обработка',
            self::Shipped => 'Изпратена',
            self::Delivered => 'Доставена',
            self::Cancelled => 'Отказана',
        };
    }

    /** Filament badge colour. */
    public function color(): string
    {
        return match ($this) {
            self::Placed => 'warning',
            self::Confirmed => 'info',
            self::Processing => 'primary',
            self::Shipped => 'info',
            self::Delivered => 'success',
            self::Cancelled => 'danger',
        };
    }

    /** The customer can be told about these changes by email (rule 26). */
    public function notifiesCustomer(): bool
    {
        return in_array($this, [self::Confirmed, self::Shipped, self::Cancelled], true);
    }
}
