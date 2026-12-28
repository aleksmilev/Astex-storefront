<?php

namespace App\Services\Audit;

use App\Models\Admin;
use App\Models\AuditLog;
use Illuminate\Support\Facades\Auth;
use Throwable;

/**
 * Records admin actions. Vocabulary (action / entity_type / Bulgarian summary) is in segment 02, rule 14.
 * A failure here must never break the action being audited.
 */
class AuditLogger
{
    /**
     * @param  array<string, array{from: mixed, to: mixed}>|null  $changes
     */
    public function log(
        string $action,
        string $entityType,
        ?string $entityId,
        string $summary,
        ?array $changes = null,
        ?Admin $admin = null,
    ): ?AuditLog {
        try {
            $admin ??= Auth::guard('admin')->user();

            return AuditLog::create([
                'admin_id' => $admin?->getKey(),
                'admin_name' => $admin?->name ?? 'Система',
                'action' => $action,
                'entity_type' => $entityType,
                'entity_id' => $entityId,
                'summary' => mb_substr($summary, 0, 500),
                'changes' => $changes === [] ? null : $changes,
                'ip' => request()->ip(),
                'created_at' => now(),
            ]);
        } catch (Throwable $e) {
            report($e);

            return null;
        }
    }
}
