<?php

namespace App\Console\Commands;

use App\Models\Basket;
use Illuminate\Console\Command;

class PruneBasketsCommand extends Command
{
    protected $signature = 'baskets:prune';

    protected $description = 'Delete guest baskets that have been idle longer than shop.basket_prune_days';

    public function handle(): int
    {
        $days = (int) config('shop.basket_prune_days');

        // Customer baskets are never pruned. Lines go with their basket (cascade).
        $deleted = Basket::query()
            ->whereNull('customer_id')
            ->where('last_activity_at', '<', now()->subDays($days))
            ->delete();

        $this->info("Deleted $deleted guest basket(s) idle for more than $days days.");

        return self::SUCCESS;
    }
}
