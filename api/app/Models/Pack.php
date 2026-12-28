<?php

namespace App\Models;

use App\Models\Concerns\CleansUpImages;
use App\Services\Media\ImageStorage;
use Database\Factories\PackFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/** A quote-only marketing card for a ready office pack. Not a priced product. */
#[Fillable([
    'name', 'title', 'seats', 'image_path', 'image_alt', 'image_variants', 'items',
    'note', 'cta_label', 'is_hidden', 'position',
])]
class Pack extends Model
{
    /** @use HasFactory<PackFactory> */
    use CleansUpImages;

    use HasFactory;

    public static function imageColumns(): array
    {
        return ['image_path' => 'image_variants'];
    }

    protected function casts(): array
    {
        return [
            'items' => 'array',
            'image_variants' => 'array',
            'is_hidden' => 'boolean',
        ];
    }

    /** @param  Builder<Pack>  $query */
    public function scopeVisible(Builder $query): void
    {
        $query->where('is_hidden', false);
    }

    /** @param  Builder<Pack>  $query */
    public function scopeOrdered(Builder $query): void
    {
        $query->orderBy('position')->orderBy('id');
    }

    /** URL of a WebP variant, falling back to the original until variants exist. */
    public function imageUrl(string $variant = 'card'): ?string
    {
        $path = $this->image_variants[$variant] ?? $this->image_path;

        return app(ImageStorage::class)->url($path);
    }
}
