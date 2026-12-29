<?php

namespace Tests\Unit\Catalog;

use App\Enums\AttributeType;
use App\Models\Brand;
use App\Models\Category;
use App\Models\CategoryAttribute;
use App\Models\Product;
use App\Services\Catalog\SpecTableBuilder;
use Tests\TestCase;

class SpecTableBuilderTest extends TestCase
{
    private function product(array $attrs, array $values, array $extra = []): Product
    {
        $category = new Category(['name' => 'Тест']);
        $category->setRelation('attributeDefinitions', collect(array_map(
            fn (array $a) => new CategoryAttribute($a + ['type' => AttributeType::Text]),
            $attrs,
        )));

        $product = new Product(['sku' => 'AX-1', 'attribute_values' => $values, 'spec_lines' => [], ...$extra]);
        $product->setRelation('brand', new Brand(['name' => 'Acme']));
        $product->setRelation('category', $category);

        return $product;
    }

    public function test_missing_attributes_are_skipped_and_empty_warranty_is_to_be_confirmed(): void
    {
        $table = (new SpecTableBuilder)->build($this->product(
            [['key' => 'a', 'label' => 'А', 'spec_group' => 'Основни'], ['key' => 'b', 'label' => 'Б', 'spec_group' => 'Друго']],
            ['a' => 'x'],
        ));

        $this->assertSame([
            ['group' => null, 'rows' => [['label' => 'Марка', 'value' => 'Acme'], ['label' => 'Продуктов код', 'value' => 'AX-1']]],
            ['group' => 'Основни', 'rows' => [['label' => 'А', 'value' => 'x']]],
            ['group' => null, 'rows' => [['label' => 'Гаранция / срок', 'value' => 'Уточнява се']]],
        ], $table);
    }

    public function test_groups_keep_first_appearance_order_and_values_are_formatted(): void
    {
        $table = (new SpecTableBuilder)->build($this->product([
            ['key' => 'n', 'label' => 'Тегло', 'type' => AttributeType::Number, 'unit' => 'кг', 'spec_group' => 'Корпус'],
            ['key' => 'o', 'label' => 'Основно', 'spec_group' => 'Основни'],
            ['key' => 'p', 'label' => 'Друго в корпуса', 'type' => AttributeType::Boolean, 'spec_group' => 'Корпус'],
            ['key' => 'd', 'label' => 'С дисплей', 'spec_group' => null],
        ], [
            'n' => 1.5, 'o' => ['value' => 'raw', 'display' => 'Показано'], 'p' => true, 'd' => 'yes',
        ], ['warranty' => '24 месеца', 'spec_lines' => ['Ред 1', 'Ред 2']]));

        $this->assertSame([null, 'Корпус', 'Основни', null, null], array_column($table, 'group'));
        $this->assertSame([['label' => 'Тегло', 'value' => '1,5 кг'], ['label' => 'Друго в корпуса', 'value' => 'Да']], $table[1]['rows']);
        $this->assertSame([['label' => 'Основно', 'value' => 'Показано'], ['label' => 'С дисплей', 'value' => 'yes']], $table[2]['rows']);
        $this->assertSame([['label' => null, 'value' => 'Ред 1'], ['label' => null, 'value' => 'Ред 2']], $table[3]['rows']);
        $this->assertSame('24 месеца', $table[4]['rows'][0]['value']);
    }
}
