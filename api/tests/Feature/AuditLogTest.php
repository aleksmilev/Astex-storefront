<?php

namespace Tests\Feature;

use App\Filament\Resources\AuditLogResource\Pages\ListAuditLogs;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Services\Audit\AuditLogger;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use LogicException;
use Tests\TestCase;

class AuditLogTest extends TestCase
{
    use RefreshDatabase;

    private function entry(array $overrides = []): AuditLog
    {
        return AuditLog::create($overrides + [
            'admin_name' => 'Мария', 'action' => 'update', 'entity_type' => 'product', 'entity_id' => 'AX-1001',
            'summary' => 'Редактиран продукт: AX-1001', 'created_at' => now(),
        ]);
    }

    public function test_logger_snapshots_admin_name_and_ip_and_resolves_the_logged_in_admin(): void
    {
        $admin = Admin::factory()->create(['name' => 'Мария']);
        $this->actingAs($admin, 'admin');

        $log = app(AuditLogger::class)->log('update', 'product', 'AX-1001', 'Редактиран продукт: AX-1001', ['price_cents' => ['from' => 100, 'to' => 200]]);

        $this->assertSame($admin->id, $log->admin_id);
        $this->assertSame('Мария', $log->admin_name);
        $this->assertSame('127.0.0.1', $log->ip);
        $this->assertEquals(['price_cents' => ['from' => 100, 'to' => 200]], $log->fresh()->changes); // jsonb reorders keys

        $admin->update(['name' => 'Нова']);
        $this->assertSame('Мария', $log->fresh()->admin_name);
    }

    public function test_logger_truncates_the_summary_and_never_throws(): void
    {
        $logger = app(AuditLogger::class);

        $long = $logger->log('update', 'product', null, str_repeat('я', 600));
        $this->assertSame(500, mb_strlen($long->summary));

        // entity_type too long for the column: the failure is swallowed
        $this->assertNull($logger->log('update', str_repeat('x', 100), null, 'x'));
    }

    public function test_existing_entries_cannot_be_updated_or_deleted(): void
    {
        $log = $this->entry();

        try {
            $log->update(['summary' => 'Друго']);
            $this->fail('update must throw');
        } catch (LogicException) {
        }

        $this->expectException(LogicException::class);
        $log->delete();
    }

    public function test_page_lists_newest_first(): void
    {
        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');
        $old = $this->entry(['created_at' => now()->subDay()]);
        $new = $this->entry(['created_at' => now()]);

        Livewire::test(ListAuditLogs::class)->assertCanSeeTableRecords([$new, $old], inOrder: true);
    }

    public function test_empty_state_text(): void
    {
        $this->actingAs(Admin::factory()->create(), 'admin');

        $this->get('/admin/audit-logs')->assertOk()->assertSee('Все още няма записи.');
    }

    public function test_date_filter_is_inclusive_and_uses_sofia_days(): void
    {
        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');

        // Summer: Sofia is UTC+3, so 21:30Z on 30 June is 00:30 on 1 July.
        $july1 = $this->entry(['created_at' => '2026-06-30 21:30:00+00']);
        $june30Late = $this->entry(['created_at' => '2026-06-30 20:59:59+00']);
        $july1End = $this->entry(['created_at' => '2026-07-01 20:59:59+00']);
        $july2 = $this->entry(['created_at' => '2026-07-01 21:00:00+00']);

        Livewire::test(ListAuditLogs::class)
            ->filterTable('period', ['from' => '2026-07-01', 'until' => '2026-07-01'])
            ->assertCanSeeTableRecords([$july1, $july1End])
            ->assertCanNotSeeTableRecords([$june30Late, $july2]);
    }

    public function test_admin_and_entity_type_filters(): void
    {
        $maria = Admin::factory()->create();
        $other = Admin::factory()->create();
        $this->actingAs($maria, 'admin');
        Filament::setCurrentPanel('admin');
        $a = $this->entry(['admin_id' => $maria->id]);
        $b = $this->entry(['admin_id' => $other->id, 'entity_type' => 'order']);

        Livewire::test(ListAuditLogs::class)
            ->filterTable('admin_id', $maria->id)
            ->assertCanSeeTableRecords([$a])->assertCanNotSeeTableRecords([$b])
            ->removeTableFilters()
            ->filterTable('entity_type', 'order')
            ->assertCanSeeTableRecords([$b])->assertCanNotSeeTableRecords([$a]);
    }

    public function test_there_are_no_create_edit_or_delete_routes(): void
    {
        $this->actingAs(Admin::factory()->create(), 'admin');
        $log = $this->entry();

        $this->get('/admin/audit-logs/create')->assertNotFound();
        $this->get("/admin/audit-logs/{$log->id}/edit")->assertNotFound();
        $this->delete("/admin/audit-logs/{$log->id}")->assertNotFound();
        $this->assertSame(1, AuditLog::count());
    }

    public function test_row_action_opens_the_view_modal(): void
    {
        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');
        $log = $this->entry();

        $component = Livewire::test(ListAuditLogs::class)->mountTableAction('view', $log)->assertHasNoErrors();

        $this->assertSame('view', $component->instance()->getMountedAction()?->getName());
    }

    public function test_changes_view_renders_field_before_after_table(): void
    {
        $log = $this->entry(['changes' => ['name' => ['from' => 'Стар', 'to' => 'Нов'], 'is_active' => ['from' => true, 'to' => false]]]);

        $this->view('filament.audit.changes', ['record' => $log])
            ->assertSeeInOrder(['Поле', 'Преди', 'След', 'name', 'Стар', 'Нов', 'is_active', 'да', 'не']);
    }

    public function test_changes_view_without_changes(): void
    {
        $this->view('filament.audit.changes', ['record' => $this->entry()])->assertSee('Няма записани промени.');
    }
}
