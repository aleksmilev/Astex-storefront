<?php

namespace App\Models;

use Database\Factories\OrderItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One line of an order, snapshotted when it was placed: name, SKU, chosen options and the prices that applied.
 * `unit_cents` = round(`unit_base_cents` × `tier_factor_bp` / 10000); `line_cents` = `unit_cents` × `qty`.
 */
#[Fillable([
    'order_id', 'product_id', 'sku', 'name', 'image_path', 'options',
    'qty', 'unit_base_cents', 'tier_factor_bp', 'unit_cents', 'line_cents', 'position',
])]
class OrderItem extends Model
{
    /** @use HasFactory<OrderItemFactory> */
    use HasFactory;

    public $timestamps = false;

    protected function casts(): array
    {
        return [
            'options' => 'array',
            'qty' => 'integer',
            'unit_base_cents' => 'integer',
            'tier_factor_bp' => 'integer',
            'unit_cents' => 'integer',
            'line_cents' => 'integer',
        ];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
