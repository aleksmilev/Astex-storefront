<?php

namespace App\Models;

use App\Enums\BasketKind;
use Database\Factories\BasketFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A guest's (`owner_token`) or customer's (`customer_id`) cart, quote list or favorites. Holds no prices:
 * every read is priced live by BasketPricer.
 */
#[Fillable(['owner_token', 'customer_id', 'kind', 'last_activity_at'])]
class Basket extends Model
{
    /** @use HasFactory<BasketFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'kind' => BasketKind::class,
            'last_activity_at' => 'datetime',
        ];
    }

    /** @return HasMany<BasketItem, $this> */
    public function items(): HasMany
    {
        return $this->hasMany(BasketItem::class)->orderBy('id');
    }
}
