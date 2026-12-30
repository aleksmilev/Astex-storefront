<?php

namespace App\Services\Orders;

use App\Enums\BasketKind;
use App\Enums\OrderEventType;
use App\Enums\OrderStatus;
use App\Events\OrderPlaced;
use App\Models\Basket;
use App\Models\Order;
use App\Models\Product;
use App\Services\Baskets\BasketOwner;
use App\Services\Baskets\BasketPricer;
use App\Services\Baskets\BasketReader;
use App\Services\Baskets\PricedLine;
use App\Services\Pricing\PriceCalculator;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Turns the owner's cart into an order (segment 14, rules 14–23). Everything is priced again on the server by
 * BasketPricer/PriceCalculator; nothing the browser computed is trusted. One transaction: lock the cart, check
 * every line, snapshot lines and totals, add the «Система» event, empty the cart. The mails follow after commit.
 */
class OrderPlacer
{
    public const EMPTY_CART = 'Количката е празна.';

    /** An idempotency key is honoured for this long. */
    private const IDEMPOTENCY_HOURS = 24;

    public function __construct(
        private readonly BasketReader $reader,
        private readonly BasketPricer $pricer,
        private readonly PriceCalculator $calculator,
        private readonly OrderNumberGenerator $numbers,
    ) {}

    /**
     * The new order, or the earlier one when the same `$idempotencyKey` already placed an order for this owner
     * (`wasRecentlyCreated` tells them apart).
     *
     * @throws ValidationException when the cart is empty
     * @throws CheckoutLinesException when a line cannot be ordered
     */
    public function place(BasketOwner $owner, CheckoutData $data, ?string $idempotencyKey = null): Order
    {
        if ($idempotencyKey !== null && ($existing = $this->existing($owner, $idempotencyKey)) !== null) {
            return $existing;
        }

        $order = null;

        for ($attempt = 0; $attempt < 2 && $order === null; $attempt++) {
            try {
                $order = DB::transaction(fn () => $this->placeInTransaction($owner, $data, $idempotencyKey));
            } catch (QueryException $e) {
                // A concurrent request with the same key inserted first: hand back its order.
                if ($idempotencyKey !== null && ($existing = $this->existing($owner, $idempotencyKey)) !== null) {
                    return $existing;
                }
                // A number collision between two transactions: the unique index caught it, try once more.
                if ($attempt === 1 || ! str_contains($e->getMessage(), 'orders_number_unique')) {
                    throw $e;
                }
            }
        }

        return $order;
    }

    private function placeInTransaction(BasketOwner $owner, CheckoutData $data, ?string $idempotencyKey): Order
    {
        $basket = $this->lockedCart($owner);

        // A parallel submit with the same key waited for the lock: the first one's order is now visible.
        if ($idempotencyKey !== null && ($existing = $this->existing($owner, $idempotencyKey)) !== null) {
            return $existing;
        }

        $priced = $this->pricer->price($basket, BasketKind::Cart);
        if ($priced->lines === []) {
            throw ValidationException::withMessages(['cart' => [self::EMPTY_CART]]);
        }

        $this->assertOrderable($priced->lines);

        $shipping = $this->calculator->shippingCents($data->delivery->value, true);
        $totals = $this->calculator->totals(array_map(fn (PricedLine $l) => $l->pricing, $priced->lines), $shipping);

        // A key already used by another owner, or an expired one, must not collide with the unique index.
        if ($idempotencyKey !== null && Order::query()->where('idempotency_key', $idempotencyKey)->exists()) {
            $idempotencyKey = null;
        }

        $order = Order::create([
            'number' => $this->numbers->generate(),
            'customer_id' => $owner->customerId,
            'status' => OrderStatus::Placed,
            'customer_name' => $data->name,
            'company' => $data->company,
            'eik' => $data->eik,
            'email' => mb_strtolower($data->email),
            'phone' => $data->phone,
            'delivery_method' => $data->delivery,
            'city' => $data->city,
            'address' => $data->address,
            'notes' => $data->notes,
            'subtotal_cents' => $totals->subtotal,
            'shipping_cents' => $totals->shipping,
            'vat_cents' => $totals->vat,
            'total_cents' => $totals->total,
            'vat_rate_bp' => $totals->vatRateBp,
            'vat_shown' => $data->vatShown,
            'terms_accepted_at' => now(),
            'idempotency_key' => $idempotencyKey,
            'owner_token' => $owner->guestToken,
        ]);

        foreach ($priced->lines as $position => $line) {
            $order->items()->create($this->snapshot($line, $position));
        }

        $order->events()->create([
            'type' => OrderEventType::Status,
            'from' => null,
            'to' => OrderStatus::Placed->value,
            'by_name' => 'Система',
            'created_at' => $order->created_at,
        ]);

        // Rule 16 refuses carts with unorderable lines, so every line was ordered: the cart is now empty.
        $basket->items()->delete();

        DB::afterCommit(fn () => OrderPlaced::dispatch($order));

        return $order;
    }

    /** The owner's cart row, locked so two submits cannot both turn the same lines into orders. */
    private function lockedCart(BasketOwner $owner): Basket
    {
        $cart = $owner->isEmpty() ? null : $this->reader->baskets($owner)->get(BasketKind::Cart->value);

        $locked = $cart === null ? null : Basket::query()->whereKey($cart->id)->lockForUpdate()->first();

        if ($locked === null) {
            throw ValidationException::withMessages(['cart' => [self::EMPTY_CART]]);
        }

        return $locked;
    }

    /** @param  list<PricedLine>  $lines */
    private function assertOrderable(array $lines): void
    {
        $bad = [];

        foreach ($lines as $line) {
            $reason = match (true) {
                $line->product === null || ! $line->productVisible => 'unavailable',
                ! $line->available => 'on_request',
                $line->optionsChanged => 'options_changed',
                default => null,
            };

            if ($reason !== null) {
                $bad[] = ['basket_item_id' => $line->item->id, 'reason' => $reason];
            }
        }

        if ($bad !== []) {
            throw new CheckoutLinesException($bad);
        }
    }

    /** @return array<string, mixed> */
    private function snapshot(PricedLine $line, int $position): array
    {
        /** @var Product $product */
        $product = $line->product;
        $pricing = $line->pricing;

        return [
            'product_id' => $product->id,
            'sku' => $product->sku,
            'name' => $product->name,
            'image_path' => $product->mainImage()?->variants['card'] ?? null,
            'options' => array_map(fn (array $o) => [
                'label' => $o['group'],
                'choice' => $o['choice'],
                'extra_cents' => $o['extra_cents'],
            ], $line->options),
            'qty' => $line->qty,
            'unit_base_cents' => $pricing->unitBase,
            'tier_factor_bp' => 10000 - $pricing->tierBp,
            'unit_cents' => $pricing->unit,
            'line_cents' => $pricing->line,
            'position' => $position,
        ];
    }

    /** An order this owner placed with this key during the last 24 hours. */
    private function existing(BasketOwner $owner, string $key): ?Order
    {
        if ($owner->isEmpty()) {
            return null;
        }

        return Order::query()
            ->where('idempotency_key', $key)
            ->where('created_at', '>=', now()->subHours(self::IDEMPOTENCY_HOURS))
            ->when(
                $owner->customerId !== null,
                fn ($q) => $q->where('customer_id', $owner->customerId),
                fn ($q) => $q->where('owner_token', $owner->guestToken),
            )
            ->first();
    }
}
