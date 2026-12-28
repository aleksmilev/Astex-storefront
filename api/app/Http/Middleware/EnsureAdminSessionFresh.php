<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Ends admin sessions the way the demo's adminActive() does (demo/cms-core.js):
 * deactivated account, 12 h since login, 2 h without a request, or a password change after this session began.
 * Used by every Filament request (panel auth middleware) and by /api/editor/* (alias `admin.fresh`).
 */
class EnsureAdminSessionFresh
{
    public const MESSAGE = 'Сесията изтече. Влезте отново.';

    public function handle(Request $request, Closure $next): Response
    {
        $guard = Auth::guard('admin');
        $admin = $guard->user();

        if (! $admin) {
            return $next($request);
        }

        $session = $request->session();
        $now = now()->timestamp;
        $passwordStamp = $admin->password_changed_at?->timestamp ?? 0;

        // A session that did not come through our login (it has no stamps) starts counting now.
        if (! $session->has('admin_login_at')) {
            $session->put([
                'admin_login_at' => $now,
                'admin_last_seen_at' => $now,
                'admin_pwd_at' => $passwordStamp,
            ]);
        }

        $expired = ! $admin->is_active
            || $now - (int) $session->get('admin_login_at') > config('admin.absolute_minutes') * 60
            || $now - (int) $session->get('admin_last_seen_at') > config('admin.idle_minutes') * 60
            || $passwordStamp !== (int) $session->get('admin_pwd_at');

        if ($expired) {
            return $this->expire($request);
        }

        $session->put('admin_last_seen_at', $now);

        return $next($request);
    }

    private function expire(Request $request): Response
    {
        // Not a user-chosen logout, so no "Изход" audit entry (see AuditAdminLogout).
        $request->attributes->set('audit.skip_logout', true);

        Auth::guard('admin')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        if ($request->expectsJson() || $request->is('api/*')) {
            return response()->json(['message' => self::MESSAGE], 401);
        }

        $request->session()->flash('admin_session_expired', self::MESSAGE);

        return redirect()->route('filament.admin.auth.login');
    }
}
