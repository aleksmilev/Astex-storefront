<?php

namespace Tests\Feature\Catalog;

use App\Enums\AttributeType;
use App\Models\Category;
use App\Models\CategoryAttribute;
use App\Models\Product;
use App\Services\Catalog\ProductValidator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductValidatorTest extends TestCase
{
    use RefreshDatabase;

    private Category $category;

    protected function setUp(): void
    {
        parent::setUp();
        $this->category = Category::factory()->create();
    }

    /** @return array<string, mixed> */
    private function data(array $override = []): array
    {
        return array_replace_recursive([
            'name' => 'Тестов продукт',
            'sku' => 'AX-5000',
            'brand' => 'Dell',
            'category_id' => $this->category->id,
            'description' => 'Описание',
            'warranty' => '24 месеца',
            'in_stock' => true,
            'is_archived' => false,
            'price_cents' => 10000,
            'discount' => ['on' => false],
            'images' => [],
            'options' => [],
            'spec_lines' => [],
            'attribute_values' => [],
        ], $override);
    }

    private function assertFails(array $data, string $message, string $field, string $tab, ?Product $existing = null): void
    {
        $result = app(ProductValidator::class)->validate($data, $existing);

        $this->assertFalse($result->ok);
        $this->assertSame($message, $result->message);
        $this->assertSame($field, $result->field);
        $this->assertSame($tab, $result->tab);
    }

    public function test_a_valid_product_passes(): void
    {
        $this->assertTrue(app(ProductValidator::class)->validate($this->data())->ok);
    }

    public function test_basic_data_rules_in_the_demo_order(): void
    {
        $this->assertFails($this->data(['name' => '  ']), 'Попълнете „Име“.', 'name', 'basic');
        $this->assertFails($this->data(['name' => str_repeat('а', 221)]), '„Име“ е твърде дълго.', 'name', 'basic');
        $this->assertFails($this->data(['sku' => '']), 'Попълнете „Код / SKU“.', 'sku', 'basic');
        $this->assertFails($this->data(['sku' => str_repeat('A', 81)]), '„Код / SKU“ е твърде дълго.', 'sku', 'basic');
        $this->assertFails($this->data(['brand' => '']), 'Попълнете „Марка“.', 'brand', 'basic');
        $this->assertFails($this->data(['brand' => str_repeat('b', 61)]), '„Марка“ е твърде дълго.', 'brand', 'basic');
        $this->assertFails($this->data(['category_id' => null]), 'Изберете категория.', 'category_id', 'basic');
        $this->assertFails($this->data(['category_id' => Category::factory()->page()->create()->id]), 'Изберете категория.', 'category_id', 'basic');
        $this->assertFails($this->data(['description' => '']), 'Попълнете „Описание“.', 'description', 'basic');
        $this->assertFails($this->data(['description' => str_repeat('а', 12001)]), '„Описание“ е твърде дълго.', 'description', 'basic');
        $this->assertFails($this->data(['warranty' => str_repeat('а', 61)]), '„Гаранция“ е твърде дълго.', 'warranty', 'basic');
    }

    public function test_the_sku_must_be_unique_ignoring_case_but_not_against_itself(): void
    {
        $existing = Product::factory()->create(['sku' => 'AX-7777']);

        $this->assertFails($this->data(['sku' => 'ax-7777']), 'Този продуктов код вече се използва.', 'sku', 'basic');
        $this->assertTrue(app(ProductValidator::class)->validate($this->data(['sku' => 'AX-7777']), $existing)->ok);
    }

    public function test_alt_text_and_image_count(): void
    {
        $this->assertFails($this->data(['images' => [['alt' => str_repeat('а', 251)]]]), '„Алтернативен текст“ е твърде дълъг.', 'images.0.alt', 'images');
        $this->assertFails($this->data(['images' => array_fill(0, 13, ['alt' => ''])]), 'Допустими са най-много 12 изображения.', 'images', 'images');
    }

    public function test_price_rules(): void
    {
        $msg = 'Въведете валидна неотрицателна стойност за „Цена“.';
        $this->assertFails($this->data(['price_cents' => -1]), $msg, 'price_cents', 'prices');
        $this->assertFails($this->data(['price_cents' => null]), $msg, 'price_cents', 'prices');
        $this->assertFails($this->data(['price_cents' => 0]), $msg, 'price_cents', 'prices');

        $this->assertTrue(app(ProductValidator::class)->validate($this->data(['price_cents' => 0, 'in_stock' => false]))->ok);
        $this->assertTrue(app(ProductValidator::class)->validate($this->data(['price_cents' => 0, 'is_archived' => true]))->ok);
    }

    public function test_discount_rules(): void
    {
        $on = fn (array $d) => $this->data(['discount' => array_merge(['on' => true, 'kind' => 'percent', 'value' => 1500], $d)]);
        $validator = app(ProductValidator::class);

        $this->assertFails($on(['value' => 0]), 'Въведете валидна стойност за „Намаление“.', 'discount.value', 'prices');
        $this->assertFails($on(['kind' => null]), 'Въведете валидна стойност за „Намаление“.', 'discount.value', 'prices');

        $this->assertTrue($validator->validate($on(['value' => 10000]))->ok);
        $this->assertFails($on(['value' => 10001]), 'Намалението не може да надвишава редовната цена (100%).', 'discount.value', 'prices');

        $this->assertTrue($validator->validate($on(['kind' => 'amount', 'value' => 10000]))->ok);
        $this->assertFails($on(['kind' => 'amount', 'value' => 10001]), 'Намалението не може да надвишава редовната цена (100%).', 'discount.value', 'prices');

        $this->assertFails($on(['starts_on' => '31.12.2026']), 'Въведете валидна дата за „Начална дата“.', 'discount.starts_on', 'prices');
        $this->assertFails($on(['ends_on' => '2026-02-30']), 'Въведете валидна дата за „Крайна дата“.', 'discount.ends_on', 'prices');
        $this->assertFails($on(['starts_on' => '2026-05-02', 'ends_on' => '2026-05-01']), 'Крайната дата трябва да е след или равна на началната.', 'discount.ends_on', 'prices');
        $this->assertTrue($validator->validate($on(['starts_on' => '2026-05-01', 'ends_on' => '2026-05-01']))->ok);
    }

    public function test_option_rules(): void
    {
        $group = fn (array $g = []) => array_merge(['label' => 'RAM', 'choices' => [['label' => '16 GB', 'extra_cents' => 0], ['label' => '32 GB', 'extra_cents' => 7000]]], $g);

        $this->assertFails($this->data(['options' => array_fill(0, 7, $group())]), 'Допустими са най-много 6 групи опции.', 'options', 'options');
        $this->assertFails($this->data(['options' => [$group(['label' => ''])]]), 'Попълнете „Група“.', 'options.0.label', 'options');
        $this->assertFails($this->data(['options' => [['label' => 'RAM', 'choices' => []]]]), 'Всяка група опции трябва да има поне един избор.', 'options.0.label', 'options');

        $many = array_fill(0, 11, ['label' => 'x', 'extra_cents' => 0]);
        $this->assertFails($this->data(['options' => [['label' => 'RAM', 'choices' => $many]]]), 'Допустими са най-много 10 избора в група.', 'options.0.label', 'options');

        $this->assertFails($this->data(['options' => [$group(['choices' => [['label' => '', 'extra_cents' => 0]]])]]), 'Попълнете „Избор“.', 'options.0.choices.0.label', 'options');
        $this->assertFails($this->data(['options' => [$group(['choices' => [['label' => 'a', 'extra_cents' => 0], ['label' => 'b', 'extra_cents' => -5]]])]]), 'Въведете валидна неотрицателна стойност за „Доплащане“.', 'options.0.choices.1.extra', 'options');
        $this->assertFails($this->data(['options' => [$group(['choices' => [['label' => 'a', 'extra_cents' => 500]]])]]), 'Първият избор е по подразбиране и не може да има доплащане.', 'options.0.choices.0.extra', 'options');
    }

    public function test_spec_rules(): void
    {
        $this->assertFails($this->data(['spec_lines' => array_fill(0, 61, 'x')]), 'Допустими са най-много 60 характеристики.', 'spec_lines', 'specs');
        $this->assertFails($this->data(['spec_lines' => [str_repeat('x', 401)]]), '„Характеристика“ е твърде дълго.', 'spec_lines.0', 'specs');
        $this->assertFails($this->data(['spec_lines' => ['ok', 'Intel · 16 GB']]), '„Характеристика“ не може да съдържа „ · “.', 'spec_lines.1', 'specs');
    }

    public function test_number_attributes_must_be_numeric(): void
    {
        CategoryAttribute::factory()->create(['category_id' => $this->category->id, 'key' => 'ram', 'label' => 'RAM', 'type' => AttributeType::Number]);

        $this->assertFails($this->data(['attribute_values' => ['ram' => 'много']]), 'Въведете число за „RAM“.', 'attribute_values.ram.value', 'specs');
        $this->assertTrue(app(ProductValidator::class)->validate($this->data(['attribute_values' => ['ram' => '16,5']]))->ok);
        $this->assertTrue(app(ProductValidator::class)->validate($this->data(['attribute_values' => ['ram' => ['value' => '', 'display' => '']]]))->ok);
    }
}
