<?php

namespace App\Console\Commands;

use App\Models\Admin;
use App\Rules\AdminPassword;
use App\Services\Audit\AuditLogger;
use Illuminate\Console\Command;

use function Laravel\Prompts\password;

/** The only way to reset an admin password (there is no "forgot password" for admins). */
class AdminPasswordCommand extends Command
{
    protected $signature = 'astex:admin-password {email : Email of the admin}';

    protected $description = 'Set a new password for an admin (prompts for it)';

    public function handle(AuditLogger $audit): int
    {
        $admin = Admin::query()->whereRaw('lower(email) = ?', [mb_strtolower(trim($this->argument('email')))])->first();

        if (! $admin) {
            $this->error('Няма администратор с този имейл.');

            return self::FAILURE;
        }

        $new = password('Нова парола');

        if ($message = AdminPassword::violation($new, $admin->email)) {
            $this->error($message);

            return self::FAILURE;
        }

        if ($new !== password('Повторете новата парола')) {
            $this->error('Паролите не съвпадат.');

            return self::FAILURE;
        }

        $admin->forceFill(['password' => $new, 'password_changed_at' => now()])->save();
        $audit->log('password', 'admin', (string) $admin->getKey(), 'Сменена парола (CLI)', admin: $admin);

        $this->info('Паролата е сменена. Отворените сесии на администратора ще бъдат прекратени.');

        return self::SUCCESS;
    }
}
