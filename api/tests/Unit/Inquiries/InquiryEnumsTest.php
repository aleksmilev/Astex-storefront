<?php

namespace Tests\Unit\Inquiries;

use App\Enums\ContactSubject;
use App\Enums\InquiryKind;
use App\Enums\InquiryStatus;
use App\Enums\SiteType;
use PHPUnit\Framework\TestCase;

class InquiryEnumsTest extends TestCase
{
    public function test_kind_labels(): void
    {
        $this->assertSame(
            ['quote' => 'Оферта', 'website' => 'Сайт', 'question' => 'Въпрос', 'contact' => 'Съобщение'],
            collect(InquiryKind::cases())->mapWithKeys(fn ($c) => [$c->value => $c->label()])->all(),
        );
        $this->assertSame(
            ['Оферти', 'Сайтове', 'Въпроси', 'Съобщения'],
            collect(InquiryKind::cases())->map->pluralLabel()->all(),
        );
    }

    public function test_status_labels_plurals_and_colours(): void
    {
        $this->assertSame(
            ['new' => 'Нов', 'processing' => 'В обработка', 'answered' => 'Отговорен', 'closed' => 'Затворен'],
            collect(InquiryStatus::cases())->mapWithKeys(fn ($c) => [$c->value => $c->label()])->all(),
        );
        $this->assertSame(
            ['Нови', 'В обработка', 'Отговорени', 'Затворени'],
            collect(InquiryStatus::cases())->map->pluralLabel()->all(),
        );
        $this->assertSame(
            ['warning', 'info', 'success', 'gray'],
            collect(InquiryStatus::cases())->map->color()->all(),
        );
    }

    public function test_site_type_labels(): void
    {
        $this->assertSame(
            ['card' => 'Визитка', 'site' => 'Фирмен сайт', 'shop' => 'Онлайн магазин', 'other' => 'Друго или промяна по съществуващ сайт'],
            collect(SiteType::cases())->mapWithKeys(fn ($c) => [$c->value => $c->label()])->all(),
        );
    }

    public function test_contact_subject_labels(): void
    {
        $this->assertSame(
            ['products' => 'Продукти и оферти', 'delivery' => 'Доставка', 'service' => 'Сервиз', 'other' => 'Друг въпрос'],
            collect(ContactSubject::cases())->mapWithKeys(fn ($c) => [$c->value => $c->label()])->all(),
        );
    }
}
