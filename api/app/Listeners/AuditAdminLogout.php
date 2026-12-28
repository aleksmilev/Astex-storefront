<?php

namespace App\Listeners;

use App\Models\Admin;
use App\Services\Audit\AuditLogger;
use Illuminate\Auth\Events\Logout;

/**
 * The guard fires Logout before the session is invalidated, so the entry is written while the admin is still known.
 */
class AuditAdminLogout
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function handle(Logout $event): void
    {
        if ($event->guard === 'admin' && $event->user instanceof Admin && ! request()->attributes->get('audit.skip_logout')) {
            $this->audit->log('logout', 'admin', (string) $event->user->getKey(), 'Изход', admin: $event->user);
        }
    }
}
