<?php

namespace Tests\Feature;

use App\Events\ProductArchived;
use App\Filament\Resources\ProductResource;
use App\Filament\Resources\ProductResource\Pages\ListProducts;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Product;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Livewire\Livewire;
use Tests\TestCase;

class ProductListTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');
    }

    public function test_the_default_filter_shows_only_active_products(): void
    {
        $active = Product::factory()->create();
        $archived = Product::factory()->archived()->create();

        Livewire::test(ListProducts::class)
            ->assertCanSeeTableRecords([$active])->assertCanNotSeeTableRecords([$archived])
            ->assertSee('1 продукт')
            ->filterTable('state', 'archived')->assertCanSeeTableRecords([$archived])->assertCanNotSeeTableRecords([$active])
            ->filterTable('state', 'all')->assertCanSeeTableRecords([$active, $archived])->assertSee('2 продукта');
    }

    public function test_search_matches_name_or_sku_ignoring_case_and_accents(): void
    {
        $a = Product::factory()->create(['sku' => 'AX-1010', 'name' => 'Монитор Dell']);
        $b = Product::factory()->create(['sku' => 'AX-1011', 'name' => 'Lenovo ThinkPad']);
        $c = Product::factory()->create(['sku' => 'AX-2000', 'name' => 'Lenovo ThinkPad Е16']);

        Livewire::test(ListProducts::class)
            ->searchTable('ax-101')->assertCanSeeTableRecords([$a, $b])->assertCanNotSeeTableRecords([$c])
            ->searchTable('thinkpad')->assertCanSeeTableRecords([$b, $c])->assertCanNotSeeTableRecords([$a])
            ->searchTable('монитор')->assertCanSeeTableRecords([$a])
            ->searchTable('zzz')->assertSee('Няма продукти.')->assertSee('Променете търсенето или филтъра.');
    }

    public function test_sorting_by_name_code_price_and_last_changed(): void
    {
        $b = Product::factory()->create(['name' => 'Б', 'sku' => 'AX-3', 'price_cents' => 5000]);
        $a = Product::factory()->create(['name' => 'А', 'sku' => 'AX-2', 'price_cents' => 9000]);
        // The cheapest regular price, but a −50% promotion makes the other one cheaper.
        $c = Product::factory()->percentDiscount(5000)->create(['name' => 'В', 'sku' => 'AX-1', 'price_cents' => 12000]);

        $list = fn (string $by) => Livewire::test(ListProducts::class)->filterTable('sort', ['by' => $by]);

        $list('name')->assertCanSeeTableRecords([$a, $b, $c], inOrder: true);
        $list('sku')->assertCanSeeTableRecords([$c, $a, $b], inOrder: true);
        $list('price')->assertCanSeeTableRecords([$b, $c, $a], inOrder: true); // 5000, 6000, 9000

        $a->forceFill(['updated_at' => now()->addMinute()])->saveQuietly();
        $list('changed')->assertCanSeeTableRecords([$a], inOrder: true);
    }

    public function test_price_sorting_ignores_scheduled_and_expired_promotions(): void
    {
        $expired = Product::factory()->percentDiscount(5000, '2020-01-01', '2020-01-02')->create(['price_cents' => 9000]);
        $plain = Product::factory()->create(['price_cents' => 8000]);

        Livewire::test(ListProducts::class)->filterTable('sort', ['by' => 'price'])
            ->assertCanSeeTableRecords([$plain, $expired], inOrder: true);
    }

    public function test_a_row_shows_the_promotion_chip_prices_and_the_options_prefix(): void
    {
        $promo = Product::factory()->percentDiscount(1500)->withOptions()->create(['name' => 'Лаптоп', 'price_cents' => 80000]);
        $plain = Product::factory()->create(['name' => 'Мишка', 'price_cents' => 1000, 'in_stock' => false]);

        Livewire::test(ListProducts::class)
            ->assertSee('Промоция −15%')
            ->assertSee('от ')
            ->assertSee('680,00 €')->assertSee('800,00 €')
            ->assertSee('с ДДС 816,00 €')
            ->assertSee('По заявка')
            ->assertSee('Няма снимка')
            ->assertSee("{$promo->sku} · {$promo->category->name} · {$promo->brand->name}");
    }

    public function test_archive_asks_for_confirmation_then_archives_and_audits(): void
    {
        Event::fake([ProductArchived::class]);
        $product = Product::factory()->create(['name' => 'Стар']);

        Livewire::test(ListProducts::class)
            ->assertTableActionExists('archive', fn ($action) => $action->isConfirmationRequired()
                && $action->getModalHeading() === 'Архивиране на продукт'
                && $action->getModalDescription() === 'Продуктът ще бъде скрит от витрината и от препоръчаните списъци. Данните се запазват.'
                && $action->getModalSubmitActionLabel() === 'Архивирай', $product)
            ->mountTableAction('archive', $product)
            ->callMountedTableAction()
            ->assertNotified('Продуктът е архивиран.')
            ->assertCanNotSeeTableRecords([$product]);

        $this->assertTrue($product->fresh()->is_archived);
        Event::assertDispatched(ProductArchived::class);
        $this->assertTrue(AuditLog::where('summary', 'Архивиран продукт: Стар')->exists());
    }

    public function test_restore_works_and_archive_is_hidden_for_archived_rows(): void
    {
        $product = Product::factory()->archived()->create(['name' => 'Архив']);

        Livewire::test(ListProducts::class)->filterTable('state', 'archived')
            ->assertTableActionHidden('archive', $product)
            ->callTableAction('restore', $product)
            ->assertNotified('Продуктът е възстановен.');

        $this->assertFalse($product->fresh()->is_archived);
        $this->assertTrue(AuditLog::where('summary', 'Възстановен продукт: Архив')->exists());
    }

    public function test_there_is_no_delete_and_duplicate_links_to_the_create_page(): void
    {
        $product = Product::factory()->create();

        $this->assertFalse(ProductResource::canDeleteAny());
        Livewire::test(ListProducts::class)->assertTableActionExists('duplicate', fn ($action) => str_contains($action->getUrl(), "duplicate={$product->id}"), $product);
    }

    public function test_the_page_renders_over_http_with_the_demo_texts(): void
    {
        Product::factory()->create();

        $this->get('/admin/products')->assertOk()
            ->assertSee('Нов продукт')->assertSee('Състояние')->assertSee('Подреди по')
            ->assertSee('Име или продуктов код…', false);
    }
}
