<?php

namespace App\Services\Baskets;

use App\Enums\BasketKind;
use App\Models\Basket;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Moves a guest's baskets into a customer's on login (rule 14). Segment 13 calls it after the customer
 * guard has logged in and the session was regenerated, then calls BasketOwner::forgetGuestCookie().
 */
class BasketMergeService
{
    public function merge(string $guestToken, int $customerId): MergeResult
    {
        return DB::transaction(function () use ($guestToken, $customerId) {
            $moved = $merged = $dropped = 0;

            foreach (BasketKind::cases() as $kind) {
                $guest = Basket::query()
                    ->where('owner_token', $guestToken)
                    ->where('kind', $kind->value)
                    ->lockForUpdate()
                    ->first();

                if ($guest === null) {
                    continue;
                }

                $customer = $this->customerBasket($customerId, $kind);

                foreach ($guest->items as $item) {
                    $same = $customer->items()
                        ->where('item_type', $item->item_type)
                        ->where('product_id', $item->product_id)
                        ->where('pack_id', $item->pack_id)
                        ->where('config_key', $item->config_key)
                        ->first();

                    if ($same !== null) {
                        // Favorites are a union (qty stays 1); cart and quote lines add up.
                        if ($kind !== BasketKind::Favorites) {
                            $same->update(['qty' => min(BasketService::MAX_QTY, $same->qty + $item->qty)]);
                        }
                        $merged++;

                        continue;
                    }

                    if ($kind !== BasketKind::Favorites && $customer->items()->count() >= BasketService::MAX_LINES) {
                        $dropped++;
                        Log::info('Basket merge dropped a guest line at the line cap.', [
                            'customer_id' => $customerId, 'kind' => $kind->value, 'product_id' => $item->product_id, 'pack_id' => $item->pack_id,
                        ]);

                        continue;
                    }

                    $item->update(['basket_id' => $customer->id]);
                    $moved++;
                }

                $customer->forceFill(['last_activity_at' => now()])->save();
                $guest->delete(); // lines that stayed behind cascade
            }

            return new MergeResult($moved, $merged, $dropped);
        });
    }

    private function customerBasket(int $customerId, BasketKind $kind): Basket
    {
        DB::table('baskets')->insertOrIgnore([
            'customer_id' => $customerId,
            'kind' => $kind->value,
            'last_activity_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return Basket::query()->where('customer_id', $customerId)->where('kind', $kind->value)->lockForUpdate()->firstOrFail();
    }
}
