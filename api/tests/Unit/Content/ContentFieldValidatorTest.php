<?php

namespace Tests\Unit\Content;

use App\Services\Content\ContentFieldValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class ContentFieldValidatorTest extends TestCase
{
    /** @return array<string, array{0: string, 1: int, 2: string, 3: ?string}> */
    public static function cases(): array
    {
        return [
            'empty' => ['text', 10, '   ', 'Попълнете „Етикет“.'],
            'too long' => ['text', 3, 'abcd', '„Етикет“ е твърде дълго.'],
            'exact max passes' => ['text', 3, 'abc', null],
            'length counts characters' => ['text', 3, 'абв', null],
            'empty beats email format' => ['email', 80, '', 'Попълнете „Етикет“.'],
            'too long beats email format' => ['email', 3, 'not-an-email', '„Етикет“ е твърде дълго.'],
            'bad email' => ['email', 80, 'a@b', 'Въведете валиден имейл за „Етикет“.'],
            'email with space' => ['email', 80, 'a b@c.bg', 'Въведете валиден имейл за „Етикет“.'],
            'good email' => ['email', 80, 'office@astex.example', null],
            'bad phone letters' => ['tel', 20, '02 abc', 'Въведете валиден телефон за „Етикет“.'],
            'phone too short' => ['tel', 20, '12345', 'Въведете валиден телефон за „Етикет“.'],
            'good phone' => ['tel', 20, '+359 2 000 00 00', null],
            'url with space' => ['url', 200, '/info /x', 'Въведете валиден адрес за „Етикет“.'],
            'url javascript' => ['url', 200, 'javascript:alert(1)', 'Въведете валиден адрес за „Етикет“.'],
            'url relative' => ['url', 200, '/info/kontakti', null],
            'url https' => ['url', 200, 'https://example.bg/a b', null],
            'url mailto' => ['url', 200, 'mailto:a@b.bg', null],
            'long keeps newlines' => ['long', 50, "a\nb", null],
        ];
    }

    #[DataProvider('cases')]
    public function test_rules_and_messages(string $type, int $max, string $value, ?string $expected): void
    {
        $field = ['label' => 'Етикет', 'type' => $type, 'max' => $max];

        $this->assertSame($expected, (new ContentFieldValidator)->check($field, $value));
    }

    public function test_normalize_trims_and_unifies_line_breaks(): void
    {
        $this->assertSame("a\nb", (new ContentFieldValidator)->normalize("  a\r\nb \n"));
    }
}
