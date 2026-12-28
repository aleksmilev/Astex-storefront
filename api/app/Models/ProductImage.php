<?php

namespace App\Models;

use App\Models\Concerns\CleansUpImages;
use App\Services\Media\ImageStorage;
use Database\Factories\ProductImageFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Position 0 is the main image. `variants` holds the WebP paths `{thumb, card, full}` once generated. */
#[Fillable(['product_id', 'path', 'variants', 'alt', 'width', 'height', 'position'])]
class ProductImage extends Model
{
    /** @use HasFactory<ProductImageFactory> */
    use CleansUpImages;

    use HasFactory;

    public static function imageColumns(): array
    {
        return ['path' => 'variants'];
    }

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
        return app(ImageStorage::class)->url($this->variants[$variant] ?? $this->path);
    }
}
