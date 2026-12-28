<?php

namespace Tests\Feature;

use App\Filament\Resources\ProductResource\Pages\CreateProduct;
use App\Filament\Resources\ProductResource\Pages\EditProduct;
use App\Models\Admin;
use App\Models\Category;
use App\Models\Product;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Livewire\Livewire;
use Tests\TestCase;

class ProductPricesTabTest extends TestCase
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
        return Product::factory()->create(array_replace(['category_id' => $this->category->id, 'price_cents' => 81059], $attrs));
    }

    public function test_the_tab_shows_the_hints_tiers_and_live_lines(): void
    {
        $this->edit($this->product())
            ->assertSee('Цените се въвеждат без ДДС. Намалението се прилага върху основната цена.')
            ->assertSee('Отстъпки за количество (автоматични)')
            ->assertSee('5+ бр.')->assertSee('−3 %')->assertSee('10+ бр.')->assertSee('−5 %')
            ->assertSee('С ДДС: 972,71 €')
            ->assertSee('Няма активно намаление');
    }

    public function test_percent_15_on_81059_shows_the_active_caption_and_saves_1500_bp(): void
    {
        $product = $this->product();

        $this->edit($product)
            ->fillForm(['discount' => ['on' => true, 'kind' => 'percent', 'value_input' => '15', 'display' => 'percent', 'starts_on' => null, 'ends_on' => null]])
            ->assertSee('Активна промоция')->assertSee('Етикет: −15% · Спестявате 121,59 €')
            ->call('save')->assertHasNoFormErrors();

        $fresh = $product->fresh();
        $this->assertSame(1500, $fresh->discount_value);
        $this->assertSame('percent', $fresh->discount_kind->value);
        $this->assertSame(68900, $fresh->price()->selling);
    }

    public function test_a_comma_percent_is_stored_as_basis_points(): void
    {
        $product = $this->product();

        $this->edit($product)->fillForm(['discount' => ['on' => true, 'kind' => 'percent', 'value_input' => '12,5']])->call('save')->assertHasNoFormErrors();

        $this->assertSame(1250, $product->fresh()->discount_value);
    }

    public function test_a_promotion_starting_tomorrow_is_scheduled_and_one_ended_yesterday_is_expired(): void
    {
        $tomorrow = now('Europe/Sofia')->addDay()->format('Y-m-d');
        $yesterday = now('Europe/Sofia')->subDay()->format('Y-m-d');

        $this->edit($this->product())
            ->fillForm(['discount' => ['on' => true, 'kind' => 'percent', 'value_input' => '10', 'starts_on' => $tomorrow, 'ends_on' => null]])
            ->assertSee('Планирана промоция · от '.now('Europe/Sofia')->addDay()->format('d.m.Y'));

        $this->edit($this->product(['sku' => 'AX-9']))
            ->fillForm(['discount' => ['on' => true, 'kind' => 'percent', 'value_input' => '10', 'starts_on' => null, 'ends_on' => $yesterday]])
            ->assertSee('Изтекла промоция · до '.now('Europe/Sofia')->subDay()->format('d.m.Y'));
    }

    public function test_an_amount_above_the_price_is_rejected_on_the_value_field(): void
    {
        $this->edit($this->product(['price_cents' => 10000]))
            ->fillForm(['discount' => ['on' => true, 'kind' => 'amount', 'value_input' => '100,01']])
            ->call('save')
            ->assertHasFormErrors(['discount.value_input' => 'Намалението не може да надвишава редовната цена (100%).']);
    }

    public function test_an_empty_or_invalid_value_and_bad_date_order_are_rejected(): void
    {
        $page = $this->edit($this->product());

        $page->fillForm(['discount' => ['on' => true, 'kind' => 'percent', 'value_input' => '']])->call('save')
            ->assertHasFormErrors(['discount.value_input' => 'Въведете валидна стойност за „Намаление“.']);

        $page->fillForm(['discount' => ['on' => true, 'kind' => 'percent', 'value_input' => '5', 'starts_on' => '2026-06-10', 'ends_on' => '2026-06-01']])->call('save')
            ->assertHasFormErrors(['discount.ends_on' => 'Крайната дата трябва да е след или равна на началната.']);
    }

    public function test_turning_the_toggle_off_clears_the_discount_but_keeps_the_label_display(): void
    {
        $product = $this->product();
        $product->forceFill(['discount_kind' => 'percent', 'discount_value' => 1500, 'discount_display' => 'amount'])->save();

        $this->edit($product)
            ->assertFormSet(['discount.on' => true, 'discount.value_input' => '15', 'discount.display' => 'amount'])
            ->fillForm(['discount' => ['on' => false]])
            ->call('save')->assertHasNoFormErrors();

        $fresh = $product->fresh();
        $this->assertNull($fresh->discount_kind);
        $this->assertSame(0, $fresh->discount_value);
        $this->assertSame('amount', $fresh->discount_display->value);
    }

    public function test_price_zero_needs_an_on_request_product(): void
    {
        $page = $this->edit($this->product());

        $page->fillForm(['price' => '0'])->call('save')
            ->assertHasFormErrors(['price' => 'Въведете валидна неотрицателна стойност за „Цена“.']);

        $page->fillForm(['price' => '0', 'in_stock' => 0])->call('save')->assertHasNoFormErrors();
        $this->assertSame(0, Product::first()->price_cents);
    }

    public function test_the_price_is_entered_with_a_comma_and_shown_back_that_way(): void
    {
        Livewire::test(CreateProduct::class)
            ->fillForm(['name' => 'Т', 'brand' => 'B', 'category_id' => $this->category->id, 'description' => 'д', 'price' => '1 049,50'])
            ->call('create')->assertHasNoFormErrors();

        $product = Product::firstOrFail();
        $this->assertSame(104950, $product->price_cents);
        $this->edit($product)->assertFormSet(['price' => '1049,50']);
    }
}
