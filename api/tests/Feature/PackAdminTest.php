<?php

namespace Tests\Feature;

use App\Filament\Resources\PackResource\Pages\CreatePack;
use App\Filament\Resources\PackResource\Pages\EditPack;
use App\Filament\Resources\PackResource\Pages\ListPacks;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Pack;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Livewire\Features\SupportTesting\Testable;
use Livewire\Livewire;
use Tests\TestCase;

class PackAdminTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        Queue::fake();
        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');
    }

    /** @param  list<string>  $items */
    private function create(array $items = ['Лаптоп'], array $form = []): Testable
    {
        return Livewire::test(CreatePack::class)->fillForm(array_replace([
            'name' => 'Стартов пакет',
            'title' => 'Старт',
            'seats' => 'до 5 работни места',
            'items' => array_map(fn ($t) => ['text' => $t], $items),
        ], $form))->call('create');
    }

    public function test_a_new_pack_gets_the_defaults_the_stock_image_and_is_appended(): void
    {
        $existing = Pack::factory()->create(['position' => 1]);

        Livewire::test(CreatePack::class)->assertSet('data.note', 'Цена според избраната конфигурация')->assertSet('data.cta_label', 'Поискай оферта за пакета');
        $this->create()->assertHasNoFormErrors();

        $pack = Pack::query()->where('name', 'Стартов пакет')->firstOrFail();
        $this->assertGreaterThan($existing->position, $pack->position);
        $this->assertNotEmpty($pack->image_path);
        Storage::disk('public')->assertExists($pack->image_path);
        $this->assertDatabaseHas('audit_logs', ['entity_type' => 'pack', 'summary' => 'Нов пакет: Стартов пакет']);
    }

    public function test_the_items_rules_show_the_bulgarian_messages(): void
    {
        $this->create([])->assertHasFormErrors(['items']);
        $this->create(array_fill(0, 13, 'т'))->assertHasFormErrors(['items']);
        $this->create(['ok', ''])->assertHasFormErrors();
        $this->create([str_repeat('а', 161)])->assertHasFormErrors();
        $this->assertSame(0, Pack::query()->count());
    }

    public function test_the_error_messages_are_the_demo_texts(): void
    {
        $this->create([])->assertHasFormErrors(['items' => 'Добавете поне една точка.']);
        $this->create(array_fill(0, 13, 'т'))->assertHasFormErrors(['items' => 'Допустими са най-много 12 точки.']);

        $messages = collect($this->create(['ok', ''])->errors()->all());
        $this->assertTrue($messages->contains('Всяка точка трябва да е между 1 и 160 знака.'));
    }

    public function test_name_title_and_seats_are_required(): void
    {
        $this->create(['x'], ['name' => ''])->assertHasFormErrors(['name']);
        $this->create(['x'], ['title' => ''])->assertHasFormErrors(['title']);
        $this->create(['x'], ['seats' => ''])->assertHasFormErrors(['seats']);
    }

    public function test_duplicate_prefills_a_copy_and_audits_it_as_a_duplicate(): void
    {
        $source = Pack::factory()->create(['name' => 'Основен']);

        Livewire::withQueryParams(['duplicate' => $source->id])->test(CreatePack::class)
            ->assertSet('data.name', 'Основен (копие)')
            ->assertSet('data.items', fn ($items) => array_column($items, 'text') === array_values($source->items))
            ->call('create')->assertHasNoFormErrors();

        $this->assertSame(2, Pack::query()->count());
        $this->assertDatabaseHas('audit_logs', ['action' => 'duplicate', 'summary' => 'Дублиран пакет: Основен (копие)']);
    }

    public function test_editing_audits_a_change_and_a_noop_save_writes_nothing(): void
    {
        $pack = Pack::factory()->create(['name' => 'Стар', 'image_path' => 'packs/x.png', 'image_variants' => ['card' => 'packs/x.webp']]);

        Livewire::test(EditPack::class, ['record' => $pack->getRouteKey()])->call('save')->assertHasNoFormErrors();
        $this->assertSame(0, AuditLog::query()->where('entity_type', 'pack')->count());

        Livewire::test(EditPack::class, ['record' => $pack->getRouteKey()])->fillForm(['name' => 'Нов'])->call('save')->assertHasNoFormErrors();
        $this->assertSame('Нов', $pack->refresh()->name);
        $this->assertDatabaseHas('audit_logs', ['entity_type' => 'pack', 'summary' => 'Редактиран пакет: Нов']);
    }

    public function test_hide_and_show_toggle_with_audit_and_notification(): void
    {
        $pack = Pack::factory()->create(['name' => 'Пакет']);

        Livewire::test(ListPacks::class)
            ->assertSee('Видим')
            ->callTableAction('hide', $pack)->assertNotified('Пакетът е скрит.');
        $this->assertTrue($pack->refresh()->is_hidden);
        $this->assertDatabaseHas('audit_logs', ['summary' => 'Скрит пакет: Пакет']);

        Livewire::test(ListPacks::class)
            ->assertSee('Скрит')->assertTableActionHidden('hide', $pack)
            ->callTableAction('show', $pack)->assertNotified('Пакетът е видим.');
        $this->assertFalse($pack->refresh()->is_hidden);
        $this->assertDatabaseHas('audit_logs', ['summary' => 'Показан пакет: Пакет']);
    }

    public function test_reorder_rewrites_positions_and_audits_once(): void
    {
        $a = Pack::factory()->create(['position' => 1]);
        $b = Pack::factory()->create(['position' => 2]);
        $c = Pack::factory()->create(['position' => 3]);

        Livewire::test(ListPacks::class)
            ->assertCanSeeTableRecords([$a, $b, $c], inOrder: true)
            ->call('reorderTable', [$c->id, $a->id, $b->id])->assertNotified('Подредбата е запазена.');

        $this->assertSame([1, 2, 3], [$c->refresh()->position, $a->refresh()->position, $b->refresh()->position]);
        $this->assertSame(1, AuditLog::query()->where('summary', 'Подредба на пакетите')->count());
    }

    public function test_the_list_shows_seats_and_point_count_and_has_the_demo_texts(): void
    {
        Pack::factory()->create(['seats' => 'до 5 работни места', 'items' => ['a', 'b', 'c']]);

        Livewire::test(ListPacks::class)->assertSee('до 5 работни места · 3 точки')->assertSee('Готови пакети');
        Pack::query()->delete();
        Livewire::test(ListPacks::class)->assertSee('Няма пакети.');
    }
}
