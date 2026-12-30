<?php

namespace App\Enums;

/** What a lead is about. `contact` is new (the demo dropped the contact form). */
enum InquiryKind: string
{
    case Quote = 'quote';
    case Website = 'website';
    case Question = 'question';
    case Contact = 'contact';

    public function label(): string
    {
        return match ($this) {
            self::Quote => 'Оферта',
            self::Website => 'Сайт',
            self::Question => 'Въпрос',
            self::Contact => 'Съобщение',
        };
    }

    /** Plural label for the admin filter. */
    public function pluralLabel(): string
    {
        return match ($this) {
            self::Quote => 'Оферти',
            self::Website => 'Сайтове',
            self::Question => 'Въпроси',
            self::Contact => 'Съобщения',
        };
    }

    /** Filament badge colour. */
    public function color(): string
    {
        return match ($this) {
            self::Quote => 'primary',
            self::Website => 'info',
            self::Question => 'warning',
            self::Contact => 'gray',
        };
    }
}
