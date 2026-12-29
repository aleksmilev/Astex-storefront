<?php

namespace App\Services\Baskets;

use App\Enums\BasketKind;
use App\Http\Resources\BasketResource;
use App\Http\Resources\FavoritesResource;
use App\Models\Basket;
use App\Models\Product;
use App\Services\Catalog\CardLoader;
use Illuminate\Support\Collection;

/** Builds the full `/api/baskets` payload for an owner. Never creates a basket. Every write returns the same payload. */
class BasketReader
{
    public function __construct(
        private readonly BasketPricer $pricer,
        private readonly CardLoader $cards,
    ) {}

    /** @return Collection<string, Basket> keyed by kind value */
    public function baskets(BasketOwner $owner): Collection
    {
        if ($owner->isEmpty()) {
            return collect();
        }

        return Basket::query()
            ->when(
                $owner->customerId !== null,
                fn ($q) => $q->where('customer_id', $owner->customerId),
                fn ($q) => $q->where('owner_token', $owner->guestToken),
            )
            ->get()
            ->keyBy(fn (Basket $b) => $b->kind->value);
    }

    /** @return array{cart: array<string, mixed>, quote: array<string, mixed>, favorites: array<string, mixed>} */
    public function payload(BasketOwner $owner): array
    {
        $baskets = $this->baskets($owner);

        return [
            'cart' => (new BasketResource($this->pricer->price($baskets->get('cart'), BasketKind::Cart)))->resolve(),
            'quote' => (new BasketResource($this->pricer->price($baskets->get('quote'), BasketKind::Quote)))->resolve(),
            'favorites' => (new FavoritesResource($this->favoriteProducts($baskets->get('favorites'))))->resolve(),
        ];
    }

    /**
     * Visible favorites only, as Cards, in the order they were added.
     *
     * @return Collection<int, Product>
     */
    public function favoriteProducts(?Basket $basket): Collection
    {
        if ($basket === null) {
            return collect();
        }

        $ids = $basket->items()->pluck('product_id');
        if ($ids->isEmpty()) {
            return collect();
        }

        $visible = Product::query()->visible()->whereIn('products.id', $ids)->pluck('products.id')->all();

        return $this->cards->load($ids->filter(fn ($id) => in_array($id, $visible, true)));
    }
}
