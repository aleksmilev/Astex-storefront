<?php

namespace App\Models;

use Database\Factories\ProductOptionChoiceFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['product_option_group_id', 'label', 'extra_cents', 'position'])]
class ProductOptionChoice extends Model
{
    /** @use HasFactory<ProductOptionChoiceFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return ['extra_cents' => 'integer', 'position' => 'integer'];
    }

    /** @return BelongsTo<ProductOptionGroup, $this> */
    public function group(): BelongsTo
    {
        return $this->belongsTo(ProductOptionGroup::class, 'product_option_group_id');
    }
}
