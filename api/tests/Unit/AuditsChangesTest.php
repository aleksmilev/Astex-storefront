<?php

namespace Tests\Unit;

use App\Filament\Support\AuditsChanges;
use App\Models\Admin;
use Tests\TestCase;

class AuditsChangesTest extends TestCase
{
    public function test_diff_lists_dirty_fields_and_skips_excluded_ones(): void
    {
        $admin = (new Admin)->newFromBuilder(['id' => 1, 'name' => 'Стар', 'email' => 'a@x.bg', 'password' => 'hash', 'updated_at' => '2026-01-01 00:00:00']);
        $admin->name = 'Нов';
        $admin->password = 'new-password-1234';
        $admin->updated_at = now();

        $this->assertSame(['name' => ['from' => 'Стар', 'to' => 'Нов']], AuditsChanges::diff($admin));
    }

    public function test_diff_can_be_restricted_and_is_empty_without_changes(): void
    {
        $admin = (new Admin)->newFromBuilder(['id' => 1, 'name' => 'Стар', 'email' => 'a@x.bg']);
        $this->assertSame([], AuditsChanges::diff($admin));

        $admin->name = 'Нов';
        $admin->email = 'b@x.bg';
        $this->assertSame(['email'], array_keys(AuditsChanges::diff($admin, ['email'])));
    }
}
