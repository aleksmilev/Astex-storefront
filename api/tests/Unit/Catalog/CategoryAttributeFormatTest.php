<?php

namespace Tests\Unit\Catalog;

use App\Enums\AttributeType;
use App\Models\CategoryAttribute;
use PHPUnit\Framework\TestCase;

class CategoryAttributeFormatTest extends TestCase
{
    private function attr(AttributeType $type, ?string $unit = null): CategoryAttribute
    {
        return new CategoryAttribute(['type' => $type, 'unit' => $unit]);
    }

    public function test_scalar_text(): void
    {
        $this->assertSame('Windows 11 Pro', $this->attr(AttributeType::Enum)->formatValue('Windows 11 Pro'));
    }

    public function test_object_with_display_shows_the_display(): void
    {
        $a = $this->attr(AttributeType::Enum);
        $v = ['value' => 'Core Ultra 5', 'display' => 'Intel Core Ultra 5 125U'];

        $this->assertSame('Intel Core Ultra 5 125U', $a->formatValue($v));
        $this->assertSame('Core Ultra 5', CategoryAttribute::rawValue($v));
        $this->assertSame('x', CategoryAttribute::rawValue('x'));
    }

    public function test_object_without_display_falls_back_to_value_and_unit(): void
    {
        $this->assertSame('16 GB', $this->attr(AttributeType::Number, 'GB')->formatValue(['value' => 16]));
    }

    public function test_number_with_unit(): void
    {
        $a = $this->attr(AttributeType::Number, 'GB');

        $this->assertSame('16 GB', $a->formatValue(16));
        $this->assertSame('16 GB', $a->formatValue(16.0));
        $this->assertSame('1.5 GB', $a->formatValue(1.5));
    }

    public function test_boolean(): void
    {
        $a = $this->attr(AttributeType::Boolean);

        $this->assertSame('Да', $a->formatValue(true));
        $this->assertSame('Не', $a->formatValue(false));
        $this->assertSame('Не', $a->formatValue(['value' => false]));
    }

    public function test_empty_values(): void
    {
        $this->assertSame('', $this->attr(AttributeType::Text)->formatValue(null));
        $this->assertSame('', $this->attr(AttributeType::Text)->formatValue(''));
    }
}
