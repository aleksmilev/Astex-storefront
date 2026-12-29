<?php

namespace App\Models;

use Database\Factories\BasketItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One line of a basket. Identity: (item_type, product_id | pack_id, config_key). Favorites always have qty 1. */
#[Fillable(['basket_id', 'item_type', 'product_id', 'pack_id', 'choice_ids', 'config_key', 'qty'])]
class BasketItem extends Model
{
    /** @use HasFactory<BasketItemFactory> */
    use HasFactory;

    public const TYPE_PRODUCT = 'product';

    public const TYPE_PACK = 'pack';

    protected function casts(): array
    {
        return [
            'choice_ids' => 'array',
            'qty' => 'integer',
        ];
    }

    /** @return BelongsTo<Basket, $this> */
    public function basket(): BelongsTo
    {
        return $this->belongsTo(Basket::class);
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /** @return BelongsTo<Pack, $this> */
    public function pack(): BelongsTo
    {
        return $this->belongsTo(Pack::class);
    }
}
