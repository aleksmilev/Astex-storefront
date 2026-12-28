<?php

namespace App\Models;

use Database\Factories\ProductImageFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

/** Position 0 is the main image. `variants` holds the WebP paths `{thumb, card, full}` once generated. */
#[Fillable(['product_id', 'path', 'variants', 'alt', 'width', 'height', 'position'])]
class ProductImage extends Model
{
    /** @use HasFactory<ProductImageFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'variants' => 'array',
            'width' => 'integer',
            'height' => 'integer',
            'position' => 'integer',
        ];
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /** A variant URL, or the original until the variants exist. */
    public function url(string $variant = 'card'): string
    {
        // Replaced by ImageStorage::url() in task 03.5.
        return Storage::disk('public')->url($this->variants[$variant] ?? $this->path);
    }
}
