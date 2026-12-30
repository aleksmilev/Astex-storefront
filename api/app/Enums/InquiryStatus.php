<?php

namespace App\Enums;

/** Processing state of an inquiry. Any status can be set to any other (demo: no transition rules). */
enum InquiryStatus: string
{
    case New = 'new';
    case Processing = 'processing';
    case Answered = 'answered';
    case Closed = 'closed';

    public function label(): string
    {
        return match ($this) {
            self::New => 'Нов',
            self::Processing => 'В обработка',
            self::Answered => 'Отговорен',
            self::Closed => 'Затворен',
        };
    }

    /** Plural label for the admin filter. */
    public function pluralLabel(): string
    {
        return match ($this) {
            self::New => 'Нови',
            self::Processing => 'В обработка',
            self::Answered => 'Отговорени',
            self::Closed => 'Затворени',
        };
    }

    /** Filament badge colour. */
    public function color(): string
    {
        return match ($this) {
            self::New => 'warning',
            self::Processing => 'info',
            self::Answered => 'success',
            self::Closed => 'gray',
        };
    }
}
