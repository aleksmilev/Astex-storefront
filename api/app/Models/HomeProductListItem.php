<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A product in the `featured` (section top) or `popular` (section promo) home list. */
#[Fillable(['list', 'product_id', 'position'])]
class HomeProductListItem extends Model
{
    protected $table = 'home_product_lists';

    protected function casts(): array
    {
        return ['position' => 'integer'];
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
