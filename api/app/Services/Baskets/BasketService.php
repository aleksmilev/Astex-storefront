<?php

namespace App\Services\Baskets;

use App\Enums\BasketKind;
use App\Models\Basket;
use App\Models\BasketItem;
use App\Models\Pack;
use App\Models\Product;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Basket writes (rules 1–4, 6, 7, 9). Rule violations are thrown as ValidationException, so the API answers
 * with the 422 {message, errors} shape. Every write runs in a transaction with the basket row locked,
 * which keeps quantity merges and the line cap correct under concurrent requests.
 */
class BasketService
{
    public const MAX_QTY = 999;

    public const MAX_LINES = 100;

    public const PACKS_QUOTE_ONLY = 'Пакетите се добавят само в запитване за оферта.';

    public const INVALID_OPTION = 'Невалидна опция за този продукт.';

    public const LINE_CAP = 'Списъкът може да съдържа най-много 100 артикула.';

    public function __construct(private readonly OptionNormalizer $options) {}

    /** Adds a line, or raises the quantity of the identical one. Returns the line. */
    public function add(BasketOwner $owner, BasketKind $kind, AddLine $line): BasketItem
    {
        $field = $line->packId !== null ? 'pack_id' : 'product_id';
        [$type, $productId, $packId, $choiceIds, $configKey] = $this->resolve($kind, $line);

        $owner->ensureToken();

        return DB::transaction(function () use ($owner, $kind, $line, $field, $type, $productId, $packId, $choiceIds, $configKey) {
            $basket = $this->lockedBasket($owner, $kind);

            $existing = $basket->items()
                ->where('item_type', $type)
                ->where('product_id', $productId)
                ->where('pack_id', $packId)
                ->where('config_key', $configKey)
                ->first();

            if ($existing !== null) {
                $existing->update(['qty' => min(self::MAX_QTY, $existing->qty + $line->qty)]);
                $item = $existing;
            } else {
                if ($basket->items()->count() >= self::MAX_LINES) {
                    $this->fail($field, self::LINE_CAP);
                }

                $item = $basket->items()->create([
                    'item_type' => $type,
                    'product_id' => $productId,
                    'pack_id' => $packId,
                    'choice_ids' => $choiceIds,
                    'config_key' => $configKey,
                    'qty' => min(self::MAX_QTY, $line->qty),
                ]);
            }

            $basket->forceFill(['last_activity_at' => now()])->save();

            return $item;
        });
    }

    /** Sets the quantity of one of the owner's lines. 404 when the line is not in this owner's basket of that kind. */
    public function setQty(BasketOwner $owner, BasketKind $kind, int $itemId, int $qty): BasketItem
    {
        if ($qty < 1 || $qty > self::MAX_QTY) {
            $this->fail('qty', 'Количеството трябва да е между 1 и '.self::MAX_QTY.'.');
        }

        return $this->withOwnItem($owner, $kind, $itemId, function (Basket $basket, BasketItem $item) use ($qty) {
            $item->update(['qty' => $qty]);
            $basket->forceFill(['last_activity_at' => now()])->save();

            return $item;
        });
    }

    public function remove(BasketOwner $owner, BasketKind $kind, int $itemId): void
    {
        $this->withOwnItem($owner, $kind, $itemId, function (Basket $basket, BasketItem $item) {
            $item->delete();
            $basket->forceFill(['last_activity_at' => now()])->save();
        });
    }

    /** Adds a visible product to the favorites. Idempotent. */
    public function addFavorite(BasketOwner $owner, int $productId): void
    {
        $product = Product::query()->with('category')->find($productId);

        if ($product === null || ! BasketPricer::isVisible($product)) {
            $this->fail('product_id', BasketPricer::NOT_AVAILABLE);
        }

        $owner->ensureToken();

        DB::transaction(function () use ($owner, $product) {
            $basket = $this->lockedBasket($owner, BasketKind::Favorites);

            $basket->items()->firstOrCreate(
                ['item_type' => BasketItem::TYPE_PRODUCT, 'product_id' => $product->id, 'pack_id' => null, 'config_key' => ''],
                ['choice_ids' => [], 'qty' => 1],
            );

            $basket->forceFill(['last_activity_at' => now()])->save();
        });
    }

    /** Removes a product from the favorites. Idempotent: an unknown product or a missing basket is not an error. */
    public function removeFavorite(BasketOwner $owner, int $productId): void
    {
        $basket = $this->findBasket($owner, BasketKind::Favorites);

        if ($basket === null) {
            return;
        }

        DB::transaction(function () use ($basket, $productId) {
            $basket = Basket::query()->whereKey($basket->id)->lockForUpdate()->firstOrFail();
            $basket->items()->where('product_id', $productId)->delete();
            $basket->forceFill(['last_activity_at' => now()])->save();
        });

        $owner->ensureToken();
    }

    /** Empties a basket, e.g. after a quote is submitted or an order is placed. */
    public function clear(BasketOwner $owner, BasketKind $kind): void
    {
        $basket = $this->findBasket($owner, $kind);

        if ($basket !== null) {
            $basket->items()->delete();
        }
    }

    /**
     * Validates the request against the catalog and normalizes the options.
     *
     * @return array{0: string, 1: ?int, 2: ?int, 3: list<int>, 4: string}
     */
    private function resolve(BasketKind $kind, AddLine $line): array
    {
        if ($line->qty < 1 || $line->qty > self::MAX_QTY) {
            $this->fail('qty', 'Количеството трябва да е между 1 и '.self::MAX_QTY.'.');
        }

        if ($line->packId !== null) {
            if ($kind !== BasketKind::Quote) {
                $this->fail('pack_id', self::PACKS_QUOTE_ONLY);
            }

            $pack = Pack::query()->visible()->find($line->packId);
            if ($pack === null) {
                $this->fail('pack_id', BasketPricer::PACK_NOT_AVAILABLE);
            }
            if ($line->choiceIds !== []) {
                $this->fail('choice_ids', self::INVALID_OPTION);
            }

            return [BasketItem::TYPE_PACK, null, $pack->id, [], ''];
        }

        $product = Product::query()
            ->with(['category', 'optionGroups.choices'])
            ->find($line->productId);

        if ($product === null || ! BasketPricer::isVisible($product)) {
            $this->fail('product_id', BasketPricer::NOT_AVAILABLE);
        }

        if ($kind === BasketKind::Cart && ! $product->in_stock) {
            $this->fail('product_id', BasketPricer::ON_REQUEST);
        }

        $selection = $this->options->normalize($product, $line->choiceIds, true);
        if (! $selection->valid) {
            $this->fail('choice_ids', self::INVALID_OPTION);
        }

        return [BasketItem::TYPE_PRODUCT, $product->id, null, $selection->choiceIds, $selection->configKey];
    }

    /** The owner's basket of this kind, created if missing, with its row locked. */
    private function lockedBasket(BasketOwner $owner, BasketKind $kind): Basket
    {
        $column = $owner->customerId !== null ? 'customer_id' : 'owner_token';
        $value = $owner->customerId ?? $owner->guestToken;

        // Two requests may both find no basket: the partial unique index makes the loser's insert a no-op.
        DB::table('baskets')->insertOrIgnore([
            $column => $value,
            'kind' => $kind->value,
            'last_activity_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return Basket::query()->where($column, $value)->where('kind', $kind->value)->lockForUpdate()->firstOrFail();
    }

    private function findBasket(BasketOwner $owner, BasketKind $kind): ?Basket
    {
        if ($owner->isEmpty()) {
            return null;
        }

        return Basket::query()
            ->when(
                $owner->customerId !== null,
                fn ($q) => $q->where('customer_id', $owner->customerId),
                fn ($q) => $q->where('owner_token', $owner->guestToken),
            )
            ->where('kind', $kind->value)
            ->first();
    }

    private function withOwnItem(BasketOwner $owner, BasketKind $kind, int $itemId, callable $work): mixed
    {
        $found = $this->findBasket($owner, $kind);
        if ($found === null) {
            throw (new ModelNotFoundException)->setModel(BasketItem::class, [$itemId]);
        }

        $result = DB::transaction(function () use ($found, $itemId, $work) {
            $basket = Basket::query()->whereKey($found->id)->lockForUpdate()->firstOrFail();
            $item = $basket->items()->whereKey($itemId)->firstOrFail();

            return $work($basket, $item);
        });

        // The write succeeded: restart the guest cookie's lifetime.
        $owner->ensureToken();

        return $result;
    }

    private function fail(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => [$message]]);
    }
}
