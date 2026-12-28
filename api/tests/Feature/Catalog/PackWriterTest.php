<?php

namespace Tests\Feature\Catalog;

use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Pack;
use App\Services\Catalog\CatalogRuleException;
use App\Services\Catalog\PackWriter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PackWriterTest extends TestCase
{
    use RefreshDatabase;

    private Admin $admin;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Queue::fake();
        $this->admin = Admin::factory()->create();
    }

    private function data(array $override = []): array
    {
        return array_replace([
            'name' => 'Стартов пакет',
            'title' => 'Старт',
            'seats' => 'до 5 работни места',
            'items' => ['5 × лаптоп', '1 × рутер'],
            'note' => '',
            'cta_label' => '',
        ], $override);
    }

    private function assertRule(array $data, string $message, string $field): void
    {
        try {
            app(PackWriter::class)->save($data, null, $this->admin);
            $this->fail('Expected a rule exception.');
        } catch (CatalogRuleException $e) {
            $this->assertSame([$message, $field], [$e->getMessage(), $e->field()]);
        }
    }

    public function test_validation_branches(): void
    {
        $this->assertRule($this->data(['name' => '']), 'Попълнете „Име“.', 'name');
        $this->assertRule($this->data(['title' => str_repeat('а', 41)]), '„Заглавие“ е твърде дълго.', 'title');
        $this->assertRule($this->data(['seats' => '']), 'Попълнете „Работни места“.', 'seats');
        $this->assertRule($this->data(['items' => []]), 'Добавете поне една точка.', 'items');
        $this->assertRule($this->data(['items' => array_fill(0, 13, 'x')]), 'Допустими са най-много 12 точки.', 'items');
        $this->assertRule($this->data(['items' => ['ok', ' ']]), 'Всяка точка трябва да е между 1 и 160 знака.', 'items.1');
        $this->assertRule($this->data(['items' => [str_repeat('а', 161)]]), 'Всяка точка трябва да е между 1 и 160 знака.', 'items.0');
        $this->assertSame(0, Pack::count());
    }

    public function test_create_applies_defaults_default_image_and_audits(): void
    {
        $pack = app(PackWriter::class)->save($this->data(), null, $this->admin);

        $this->assertSame('Цена според избраната конфигурация', $pack->note);
        $this->assertSame('Поискай оферта за пакета', $pack->cta_label);
        $this->assertNotNull($pack->image_path);
        $this->assertTrue(Storage::disk('public')->exists($pack->image_path));
        $this->assertSame(1, $pack->position);
        $this->assertSame('Нов пакет: Стартов пакет', AuditLog::latest('id')->first()->summary);
    }

    public function test_duplicate_prefills_a_copy_and_audits_as_duplicate(): void
    {
        $original = app(PackWriter::class)->save($this->data(), null, $this->admin);

        $data = app(PackWriter::class)->duplicateData($original);
        $this->assertSame('Стартов пакет (копие)', $data['name']);

        $copy = app(PackWriter::class)->save($data, null, $this->admin, duplicated: true);

        $this->assertSame($original->image_path, $copy->image_path);
        $this->assertSame(2, $copy->position);
        $log = AuditLog::latest('id')->first();
        $this->assertSame(['duplicate', 'Дублиран пакет: Стартов пакет (копие)'], [$log->action, $log->summary]);
    }

    public function test_edit_audits_only_real_changes(): void
    {
        $pack = app(PackWriter::class)->save($this->data(), null, $this->admin);
        $audits = AuditLog::count();

        app(PackWriter::class)->save($this->data(), $pack, $this->admin);
        $this->assertSame($audits, AuditLog::count());

        app(PackWriter::class)->save($this->data(['title' => 'Нов']), $pack, $this->admin);
        $this->assertSame('Редактиран пакет: Стартов пакет', AuditLog::latest('id')->first()->summary);
    }

    public function test_hide_and_show_audit(): void
    {
        $pack = Pack::factory()->create(['name' => 'Пакет 2']);

        app(PackWriter::class)->setHidden($pack, true, $this->admin);
        $this->assertTrue($pack->fresh()->is_hidden);
        $this->assertSame('Скрит пакет: Пакет 2', AuditLog::latest('id')->first()->summary);

        app(PackWriter::class)->setHidden($pack, false, $this->admin);
        $this->assertFalse($pack->fresh()->is_hidden);
        $this->assertSame('Показан пакет: Пакет 2', AuditLog::latest('id')->first()->summary);
    }

    public function test_reorder_audits(): void
    {
        [$a, $b] = Pack::factory()->count(2)->sequence(['position' => 1], ['position' => 2])->create();

        app(PackWriter::class)->reorder([$b->id, $a->id], $this->admin);

        $this->assertSame([1, 2], [$b->fresh()->position, $a->fresh()->position]);
        $this->assertSame(1, AuditLog::where('summary', 'Подредба на пакетите')->where('action', 'reorder')->count());
    }
}
