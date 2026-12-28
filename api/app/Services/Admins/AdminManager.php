<?php

namespace App\Services\Admins;

use App\Filament\Support\AuditsChanges;
use App\Models\Admin;
use App\Services\Audit\AuditLogger;
use Illuminate\Support\Facades\DB;

/**
 * Admin account rules shared by the Filament screens and the CLI: create/edit, and the activation limits
 * (never yourself, never the last active admin). There is no hard delete.
 */
class AdminManager
{
    public function __construct(private readonly AuditLogger $audit) {}

    /** @param array{name: string, email: string, password: string} $data */
    public function create(array $data): Admin
    {
        $admin = Admin::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'is_active' => true,
            'password_changed_at' => now(),
        ]);

        $this->audit->log('create', 'admin_user', (string) $admin->getKey(), "Нов администратор: {$admin->email}");

        return $admin;
    }

    /** @param array{name?: string, email?: string} $data */
    public function update(Admin $admin, array $data): Admin
    {
        $admin->fill(array_intersect_key($data, array_flip(['name', 'email'])));
        $changes = AuditsChanges::diff($admin);

        if ($changes === []) {
            return $admin;
        }

        $admin->save();
        $this->audit->log('update', 'admin_user', (string) $admin->getKey(), "Редактиран администратор: {$admin->email}", $changes);

        return $admin;
    }

    public function deactivate(Admin $target, Admin $actor): void
    {
        if ($target->is($actor)) {
            throw new AdminRuleException('Не можете да деактивирате собствения си акаунт.');
        }

        DB::transaction(function () use ($target): void {
            // Lock the active admins so two simultaneous deactivations cannot both pass the check.
            $otherActive = Admin::active()->whereKeyNot($target->getKey())->lockForUpdate()->pluck('id')->count();

            if ($otherActive === 0) {
                throw new AdminRuleException('Трябва да остане поне един активен администратор.');
            }

            if ($target->is_active) {
                $target->update(['is_active' => false]);
                $this->audit->log('archive', 'admin_user', (string) $target->getKey(), "Деактивиран администратор: {$target->email}");
            }
        });
    }

    public function activate(Admin $target): void
    {
        if (! $target->is_active) {
            $target->update(['is_active' => true]);
            $this->audit->log('restore', 'admin_user', (string) $target->getKey(), "Активиран администратор: {$target->email}");
        }
    }
}
