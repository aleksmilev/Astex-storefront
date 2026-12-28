<?php

namespace Tests\Feature;

use App\Enums\AttributeType;
use App\Filament\Resources\ProductResource\Pages\EditProduct;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\CategoryAttribute;
use App\Models\Product;
use Database\Seeders\CatalogSeeder;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Livewire\Livewire;
use Tests\TestCase;

class ProductOptionsSpecsTabTest extends TestCase
{
    use RefreshDatabase;

    private Category $category;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Queue::fake();
        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');
        $this->category = Category::factory()->create();
    }

    private function edit(Product $product)
    {
        return Livewire::test(EditProduct::class, ['record' => $product->getRouteKey()]);
    }

    private function product(array $attrs = []): Product
    {
        return Product::factory()->create(array_replace(['category_id' => $this->category->id], $attrs));
    }

    private function errorsOf($page): string
    {
        return json_encode($page->errors()->toArray(), JSON_UNESCAPED_UNICODE);
    }

    private function group(string $label = 'RAM', ?array $choices = null): array
    {
        return ['label' => $label, 'choices' => $choices ?? [['label' => '16 GB', 'extra' => '0,00'], ['label' => '32 GB', 'extra' => '70,00']]];
    }

    public function test_options_load_in_the_form_and_save_with_extras_in_cents(): void
    {
        $product = $this->product();

        $page = $this->edit($product)->assertSee('Опциите се показват на страницата на продукта')
            ->fillForm(['options' => [$this->group()]])->call('save')->assertHasNoFormErrors();

        $choices = $product->fresh()->optionGroups->first()->choices;
        $this->assertSame([0, 7000], $choices->pluck('extra_cents')->all());

        $page->assertFormSet(fn (array $state) => collect($state['options'])->first()['choices'] !== null);
        $this->assertSame('70,00', collect(collect($page->get('data.options'))->first()['choices'])->last()['extra']);
    }

    public function test_seven_groups_show_the_six_groups_message(): void
    {
        $page = $this->edit($this->product())->fillForm(['options' => array_fill(0, 7, $this->group())])->call('save');

        $this->assertStringContainsString('Допустими са най-много 6 групи опции.', $this->errorsOf($page));
    }

    public function test_a_first_choice_with_an_extra_is_rejected(): void
    {
        $page = $this->edit($this->product())
            ->fillForm(['options' => [$this->group('RAM', [['label' => '16 GB', 'extra' => '5,00']])]])->call('save');

        $this->assertStringContainsString('Първият избор е по подразбиране и не може да има доплащане.', $this->errorsOf($page));
    }

    public function test_an_invalid_extra_and_an_empty_group_name_are_rejected(): void
    {
        $page = $this->edit($this->product())
            ->fillForm(['options' => [$this->group('RAM', [['label' => 'a', 'extra' => '0'], ['label' => 'b', 'extra' => 'много']])]])->call('save');
        $this->assertStringContainsString('Въведете валидна неотрицателна стойност за „Доплащане“.', $this->errorsOf($page));

        $page = $this->edit($this->product(['sku' => 'AX-9']))->fillForm(['options' => [$this->group('')]])->call('save');
        $this->assertStringContainsString('Попълнете „Група“.', $this->errorsOf($page));
    }

    public function test_removing_the_last_option_group_clears_the_options(): void
    {
        $product = Product::factory()->withOptions()->create(['category_id' => $this->category->id]);

        $this->edit($product)->fillForm(['options' => []])->call('save')->assertHasNoFormErrors();

        $this->assertSame(0, $product->fresh()->optionGroups()->count());
    }

    public function test_spec_lines_are_saved_in_order_without_blanks_and_reject_the_separator(): void
    {
        $product = $this->product();

        $this->edit($product)->assertSee('Редовете стават списък с характеристики')
            ->fillForm(['spec_lines' => [['line' => 'Core i5'], ['line' => ''], ['line' => '16 GB']]])->call('save')->assertHasNoFormErrors();
        $this->assertSame(['Core i5', '16 GB'], $product->fresh()->spec_lines);

        $page = $this->edit($product)->fillForm(['spec_lines' => [['line' => 'Intel · 16 GB']]])->call('save');
        $this->assertStringContainsString('„Характеристика“ не може да съдържа „ · “.', $this->errorsOf($page));
        $this->assertSame(['Core i5', '16 GB'], $product->fresh()->spec_lines);
    }

    public function test_attribute_fields_follow_the_category_and_save_as_scalar_or_value_and_display(): void
    {
        CategoryAttribute::factory()->create(['category_id' => $this->category->id, 'key' => 'ram', 'label' => 'RAM', 'type' => AttributeType::Number, 'unit' => 'GB', 'spec_group' => 'Основни']);
        CategoryAttribute::factory()->create(['category_id' => $this->category->id, 'key' => 'cpu', 'label' => 'Процесор', 'type' => AttributeType::Enum, 'spec_group' => 'Основни']);
        CategoryAttribute::factory()->create(['category_id' => $this->category->id, 'key' => 'ssd', 'label' => 'SSD', 'type' => AttributeType::Boolean, 'position' => 3]);
        $product = $this->product();

        $this->edit($product)
            ->assertSee('Атрибути на категорията')->assertSee('RAM')->assertSee('Процесор')->assertSee('Текст за показване')
            ->fillForm(['attribute_values' => [
                'ram' => ['value' => '16', 'display' => ''],
                'cpu' => ['value' => 'Core i5', 'display' => 'Intel Core i5-1335U'],
                'ssd' => ['value' => '1', 'display' => ''],
            ]])
            ->call('save')->assertHasNoFormErrors();

        $this->assertEquals(['ram' => 16, 'cpu' => ['value' => 'Core i5', 'display' => 'Intel Core i5-1335U'], 'ssd' => true], $product->fresh()->attribute_values);
    }

    public function test_a_non_numeric_value_in_a_number_attribute_is_rejected(): void
    {
        CategoryAttribute::factory()->create(['category_id' => $this->category->id, 'key' => 'ram', 'label' => 'RAM', 'type' => AttributeType::Number]);

        $page = $this->edit($this->product())->fillForm(['attribute_values' => ['ram' => ['value' => 'много']]])->call('save');

        $this->assertStringContainsString('Въведете число за „RAM“.', $this->errorsOf($page));
    }

    public function test_changing_the_category_drops_attributes_of_the_old_one_and_warns(): void
    {
        CategoryAttribute::factory()->create(['category_id' => $this->category->id, 'key' => 'ram', 'label' => 'RAM', 'type' => AttributeType::Number]);
        $other = Category::factory()->create();
        CategoryAttribute::factory()->create(['category_id' => $other->id, 'key' => 'size', 'label' => 'Размер', 'type' => AttributeType::Text]);
        $product = $this->product(['attribute_values' => ['ram' => 16]]);

        $this->edit($product)
            ->fillForm(['category_id' => $other->id])
            ->assertNotified('Атрибутите, които не принадлежат на новата категория, ще бъдат премахнати.')
            ->assertSee('Размер')
            ->call('save')->assertHasNoFormErrors();

        $this->assertEquals([], $product->fresh()->attribute_values);
    }

    public function test_a_seeded_product_opens_and_saves_without_any_change(): void
    {
        $this->seed(CatalogSeeder::class);
        $product = Product::where('sku', 'AX-1001')->firstOrFail();
        $before = $product->fresh();
        $audits = AuditLog::count();

        $this->edit($product)->assertSee('Памет (RAM)')->call('save')->assertHasNoFormErrors();

        $after = $product->fresh();
        $this->assertSame($before->updated_at->format('U.u'), $after->updated_at->format('U.u'));
        $this->assertEquals($before->attribute_values, $after->attribute_values);
        $this->assertSame($before->spec_lines, $after->spec_lines);
        $this->assertSame($before->optionGroups->pluck('id')->all(), $after->optionGroups->pluck('id')->all());
        $this->assertSame($audits, AuditLog::count());
        $this->assertNotEmpty($after->attribute_values);
    }
}
