<?php

namespace Tests\Feature;

use App\Filament\Resources\ProductResource\Pages\CreateProduct;
use App\Filament\Resources\ProductResource\Pages\EditProduct;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Product;
use App\Models\SlugRedirect;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Livewire\Livewire;
use Tests\Support\MakesImages;
use Tests\TestCase;

class ProductEditorTest extends TestCase
{
    use MakesImages;
    use RefreshDatabase;

    private Category $category;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Queue::fake();

        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');
        $this->category = Category::factory()->create(['name' => 'Лаптопи']);
    }

    private function fill(array $override = []): array
    {
        return array_replace([
            'name' => 'Нов лаптоп',
            'sku' => 'AX-5000',
            'brand' => 'Dell',
            'category_id' => $this->category->id,
            'in_stock' => true,
            'description' => 'Описание',
            'price' => '1 049,50',
        ], $override);
    }

    public function test_create_has_the_new_product_defaults(): void
    {
        Product::factory()->create(['sku' => 'AX-2010', 'category_id' => $this->category->id]);

        Livewire::test(CreateProduct::class)
            ->assertFormSet(['sku' => 'AX-2011', 'category_id' => $this->category->id, 'in_stock' => true])
            ->assertSee('Нов продукт');
    }

    public function test_create_saves_the_product_generates_the_slug_and_audits(): void
    {
        Livewire::test(CreateProduct::class)
            ->fillForm($this->fill())
            ->call('create')
            ->assertHasNoFormErrors()
            ->assertNotified('Продуктът е запазен.');

        $product = Product::where('sku', 'AX-5000')->firstOrFail();
        $this->assertSame('nov-laptop-ax-5000', $product->slug);
        $this->assertSame(104950, $product->price_cents);
        $this->assertSame('Dell', $product->brand->name);
        $this->assertSame('Нов продукт: Нов лаптоп', AuditLog::latest('id')->first()->summary);
    }

    public function test_validator_messages_land_on_the_field(): void
    {
        Livewire::test(CreateProduct::class)->fillForm($this->fill(['name' => '']))->call('create')
            ->assertHasFormErrors(['name' => 'Попълнете „Име“.']);
        Livewire::test(CreateProduct::class)->fillForm($this->fill(['price' => 'abc']))->call('create')
            ->assertHasFormErrors(['price' => 'Въведете валидна неотрицателна стойност за „Цена“.']);
        Livewire::test(CreateProduct::class)->fillForm($this->fill(['category_id' => null]))->call('create')
            ->assertHasFormErrors(['category_id' => 'Изберете категория.']);

        $this->assertSame(0, Product::count());
    }

    public function test_a_duplicate_sku_in_another_case_is_rejected_on_the_sku_field(): void
    {
        Product::factory()->create(['sku' => 'AX-5000']);

        Livewire::test(CreateProduct::class)->fillForm($this->fill(['sku' => 'ax-5000']))->call('create')
            ->assertHasFormErrors(['sku' => 'Този продуктов код вече се използва.']);
    }

    public function test_edit_loads_the_record_disables_the_sku_and_saves(): void
    {
        $product = Product::factory()->withOptions()->percentDiscount(1500)->create(['name' => 'Стар', 'sku' => 'AX-1002', 'category_id' => $this->category->id]);

        Livewire::test(EditProduct::class, ['record' => $product->getRouteKey()])
            ->assertFormSet(['name' => 'Стар', 'sku' => 'AX-1002'])
            ->fillForm(['name' => 'Нов'])
            ->call('save')
            ->assertHasNoFormErrors()
            ->assertNotified('Продуктът е запазен.');

        $fresh = $product->fresh();
        $this->assertSame('AX-1002', $fresh->sku);
        $this->assertSame('nov-ax-1002', $fresh->slug);
        $this->assertTrue(SlugRedirect::where('entity_type', 'product')->where('entity_id', $product->id)->exists());
        // Tabs that do not exist yet must not wipe their data.
        $this->assertSame(2, $fresh->optionGroups()->count());
        $this->assertSame(1500, $fresh->discount_value);
        $this->assertSame('Редактиран продукт: Нов', AuditLog::latest('id')->first()->summary);
    }

    public function test_the_sku_field_is_disabled_when_editing_and_open_when_creating(): void
    {
        $product = Product::factory()->create(['category_id' => $this->category->id]);

        $skuInput = fn (string $html): string => preg_match('/<input[^>]*wire:model="data\.sku"[^>]*>/', $html, $m) ? $m[0] : '';

        $edit = Livewire::test(EditProduct::class, ['record' => $product->getRouteKey()])
            ->assertSee('Кодът на съществуващ продукт не се променя.');
        $this->assertStringContainsString('disabled', $skuInput($edit->html()));

        $create = Livewire::test(CreateProduct::class)->assertDontSee('Кодът на съществуващ продукт не се променя.');
        $this->assertNotSame('', $skuInput($create->html()));
        $this->assertStringNotContainsString('disabled', $skuInput($create->html()));
    }

    public function test_two_saves_in_a_row_do_not_conflict_with_themselves(): void
    {
        $product = Product::factory()->create(['category_id' => $this->category->id]);

        Livewire::test(EditProduct::class, ['record' => $product->getRouteKey()])
            ->fillForm(['name' => 'Първо'])->call('save')->assertHasNoFormErrors()
            ->fillForm(['name' => 'Второ'])->call('save')->assertHasNoFormErrors();

        $this->assertSame('Второ', $product->fresh()->name);
    }

    public function test_a_stale_form_shows_the_conflict_and_does_not_save(): void
    {
        $product = Product::factory()->create(['name' => 'Оригинал', 'category_id' => $this->category->id]);

        $page = Livewire::test(EditProduct::class, ['record' => $product->getRouteKey()]);
        $product->touch(); // someone else saved

        $page->fillForm(['name' => 'Моя промяна'])->call('save')
            ->assertNotified('Записът е променен от друг потребител. Презаредете и опитайте отново.');

        $this->assertSame('Оригинал', $product->fresh()->name);
    }

    public function test_duplicate_prefills_the_form_and_saves_a_copy_with_the_duplicate_audit(): void
    {
        $source = Product::factory()->withOptions()->create(['name' => 'Оригинал', 'sku' => 'AX-1234', 'category_id' => $this->category->id, 'price_cents' => 5000]);

        $this->get('/admin/products/create?duplicate='.$source->id);

        Livewire::withQueryParams(['duplicate' => $source->id])->test(CreateProduct::class)
            ->assertFormSet(['name' => 'Оригинал (копие)', 'sku' => 'AX-1234-COPY', 'price' => '50,00'])
            ->assertSee('Дублиране на продукт')
            ->call('create')->assertHasNoFormErrors();

        $copy = Product::where('sku', 'AX-1234-COPY')->firstOrFail();
        $this->assertSame(2, $copy->optionGroups()->count());
        $this->assertSame('Дублиран продукт: Оригинал (копие)', AuditLog::latest('id')->first()->summary);
        $this->assertSame(1, Product::where('sku', 'AX-1234')->count());
    }

    public function test_a_non_image_upload_shows_the_types_message(): void
    {
        $page = Livewire::test(CreateProduct::class)->fillForm($this->fill());
        $page->fillForm(['images' => [['path' => [UploadedFile::fake()->create('notes.txt', 10, 'text/plain')], 'alt' => '']]])
            ->call('create')
            ->assertHasErrors();
        $this->assertStringContainsString('Позволени са JPG, PNG, WebP и AVIF.', json_encode($page->errors()->toArray(), JSON_UNESCAPED_UNICODE));

        $this->assertSame(0, Product::count());
    }

    public function test_uploaded_images_are_stored_with_alt_text_and_reordering_changes_the_main_image(): void
    {
        $first = UploadedFile::fake()->createWithContent('one.jpg', $this->imageBytes('jpeg', 300, 200));
        $second = UploadedFile::fake()->createWithContent('two.png', $this->imageBytes('png', 200, 300));

        Livewire::test(CreateProduct::class)->fillForm($this->fill())
            ->fillForm(['images' => [['path' => [$first], 'alt' => 'Първа'], ['path' => [$second], 'alt' => 'Втора']]])
            ->call('create')->assertHasNoFormErrors();

        $product = Product::where('sku', 'AX-5000')->firstOrFail();
        $this->assertSame(['Първа', 'Втора'], $product->images->pluck('alt')->all());
        $this->assertSame('Първа', $product->mainImage()->alt);
        Storage::disk('public')->assertExists($product->images[0]->path);

        $page = Livewire::test(EditProduct::class, ['record' => $product->getRouteKey()]);
        $keys = array_keys($page->get('data.images'));
        $page->set('data.images', array_reverse($page->get('data.images'), true))->call('save')->assertHasNoFormErrors();

        $this->assertSame('Втора', $product->fresh()->mainImage()->alt);
        $this->assertCount(2, $keys);
    }

    public function test_deep_links_open_the_requested_tab(): void
    {
        $product = Product::factory()->create(['category_id' => $this->category->id]);

        $this->get("/admin/products/{$product->id}/edit?tab=prices")->assertOk()->assertSee('Цена без ДДС (€)');
    }
}
