<?php

namespace Tests\Unit;

use App\Models\Customer;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class CustomerTest extends TestCase
{
    public function test_email_is_stored_trimmed_and_lowercase(): void
    {
        $customer = new Customer(['email' => "  Ivan.PETROV@Example.BG \n"]);

        $this->assertSame('ivan.petrov@example.bg', $customer->email);
    }

    /** @return array<string, array{string, string}> */
    public static function initialsCases(): array
    {
        return [
            'two words' => ['Иван Петров', 'ИП'],
            'lowercase letters are uppercased' => ['иван петров', 'ИП'],
            'one word' => ['Мария', 'М'],
            'three words use the first two' => ['Иван Петров Йорданов', 'ИП'],
            'extra spaces' => ['  Иван   Петров ', 'ИП'],
            'latin' => ['John Smith', 'JS'],
            'empty' => ['', '?'],
            'blank' => ['   ', '?'],
        ];
    }

    #[DataProvider('initialsCases')]
    public function test_initials(string $name, string $expected): void
    {
        $this->assertSame($expected, (new Customer(['name' => $name]))->initials());
    }

    public function test_first_name_is_the_first_word(): void
    {
        $this->assertSame('Иван', (new Customer(['name' => '  Иван Петров']))->firstName());
        $this->assertSame('', (new Customer(['name' => '']))->firstName());
    }

    public function test_hidden_attributes_stay_out_of_arrays(): void
    {
        $array = (new Customer(['name' => 'А', 'password' => 'secret-password']))->toArray();

        $this->assertArrayNotHasKey('password', $array);
        $this->assertArrayNotHasKey('remember_token', $array);
    }
}
