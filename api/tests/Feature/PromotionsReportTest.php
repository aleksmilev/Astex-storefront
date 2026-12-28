<?php

namespace Tests\Feature;

use App\Filament\Pages\PromotionsReport;
use App\Models\Admin;
use App\Models\Product;
use Carbon\Carbon;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class PromotionsReportTest extends TestCase
{
    use RefreshDatabase;

    private Product $active;

    private Product $scheduled;

    private Product $expired;

    private Product $none;

    private Product $archived;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow('2026-06-15 10:00:00');
        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');

        $this->active = Product::factory()->percentDiscount(1500, '2026-06-15', '2026-06-20')->create(['name' => 'Б активен', 'price_cents' => 10000]);
        $this->scheduled = Product::factory()->amountDiscount(1000, '2026-06-16')->create(['name' => 'А планиран']);
        $this->expired = Product::factory()->percentDiscount(1250, null, '2026-06-14')->create(['name' => 'В изтекъл']);
        $this->none = Product::factory()->create(['name' => 'Г без']);
        $this->archived = Product::factory()->percentDiscount(1500)->archived()->create(['name' => 'Д архивиран']);
    }

    public function test_the_stats_line_counts_each_state_and_skips_archived_products(): void
    {
        $this->assertSame('Активни: 1 · Планирани: 1 · Изтекли: 1', Livewire::test(PromotionsReport::class)->instance()->statsLine());

        Livewire::test(PromotionsReport::class)
            ->assertSee('Активни: 1 · Планирани: 1 · Изтекли: 1')
            ->assertSee('Промоциите се изчисляват по календарната дата в София.');
    }

    public function test_the_default_order_is_active_scheduled_expired_then_none(): void
    {
        Livewire::test(PromotionsReport::class)
            ->assertCanSeeTableRecords([$this->active, $this->scheduled, $this->expired, $this->none], inOrder: true)
            ->assertCanNotSeeTableRecords([$this->archived]);
    }

    public function test_the_state_filter_narrows_the_list(): void
    {
        Livewire::test(PromotionsReport::class)
            ->filterTable('state', 'scheduled')
            ->assertCanSeeTableRecords([$this->scheduled])->assertCanNotSeeTableRecords([$this->active, $this->expired, $this->none])
            ->filterTable('state', 'expired')->assertCanSeeTableRecords([$this->expired])->assertCanNotSeeTableRecords([$this->active])
            ->filterTable('state', 'none')->assertCanSeeTableRecords([$this->none])->assertCanNotSeeTableRecords([$this->active])
            ->filterTable('state', 'active')->assertCanSeeTableRecords([$this->active])->assertCanNotSeeTableRecords([$this->none])
            ->filterTable('state', 'all')->assertCanSeeTableRecords([$this->active, $this->none]);
    }

    public function test_the_sofia_date_decides_the_boundaries(): void
    {
        // 23:30 UTC on the 14th is already the 15th in Sofia, so the promotion starting on the 15th is active.
        Carbon::setTestNow('2026-06-14 23:30:00');

        Livewire::test(PromotionsReport::class)->filterTable('state', 'active')->assertCanSeeTableRecords([$this->active])->assertCanNotSeeTableRecords([$this->expired]);
    }

    public function test_the_rows_show_the_discount_detail_and_the_selling_price_when_active(): void
    {
        $this->assertSame('15% · 15.06.2026 – 20.06.2026', PromotionsReport::detail($this->rowFor($this->active)));
        $this->assertSame('10,00 € · 16.06.2026 – Без краен срок', PromotionsReport::detail($this->rowFor($this->scheduled)));
        $this->assertSame('12,5% · Веднага – 14.06.2026', PromotionsReport::detail($this->rowFor($this->expired)));
        $this->assertStringStartsWith('Основна цена ', PromotionsReport::detail($this->rowFor($this->none)));

        Livewire::test(PromotionsReport::class)->assertSee('85,00 €')->assertSee('Планирана')->assertSee('Изтекла')->assertSee('Без намаление');
    }

    public function test_search_matches_name_or_code(): void
    {
        Livewire::test(PromotionsReport::class)
            ->searchTable('планиран')->assertCanSeeTableRecords([$this->scheduled])->assertCanNotSeeTableRecords([$this->active])
            ->searchTable($this->none->sku)->assertCanSeeTableRecords([$this->none])->assertCanNotSeeTableRecords([$this->scheduled]);
    }

    public function test_the_configure_action_links_to_the_prices_tab(): void
    {
        Livewire::test(PromotionsReport::class)
            ->assertTableActionHasUrl('configure', route('filament.admin.resources.products.edit', ['record' => $this->active]).'?tab=prices', $this->active);
    }

    private function rowFor(Product $product): Product
    {
        return Product::query()->withPromoStatus()->findOrFail($product->id);
    }
}
