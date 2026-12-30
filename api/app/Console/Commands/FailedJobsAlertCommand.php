<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Queue\Failed\FailedJobProviderInterface;
use Illuminate\Support\Facades\Mail;

/** Daily alert: e-mails the shop when there are failed queue jobs (segment 16, rule 26). */
class FailedJobsAlertCommand extends Command
{
    protected $signature = 'queue:failed-alert';

    protected $description = 'Е-мейл до SHOP_NOTIFY_EMAIL, ако има неуспешни задачи в опашката';

    public function handle(FailedJobProviderInterface $failed): int
    {
        $count = count($failed->all());
        if ($count === 0) {
            $this->info('Няма неуспешни задачи.');

            return self::SUCCESS;
        }

        $to = config('shop.notify_email');
        if (! $to) {
            $this->warn("Неуспешни задачи: {$count}, но SHOP_NOTIFY_EMAIL не е зададен.");

            return self::FAILURE;
        }

        // Sent directly, not queued: the queue is exactly what may be broken.
        Mail::raw(
            "Неуспешни задачи в опашката: {$count}.\n\nВижте ги с `php artisan queue:failed` и ги изпълнете отново с `php artisan queue:retry all` след като причината е отстранена.",
            fn ($message) => $message->to($to)->subject("Astex: неуспешни задачи в опашката ({$count})"),
        );
        $this->info("Изпратено известие: {$count} неуспешни задачи.");

        return self::SUCCESS;
    }
}
