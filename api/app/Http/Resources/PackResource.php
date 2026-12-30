<?php

namespace App\Http\Resources;

use App\Models\Pack;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A ready office pack. The admin-only `name`, `is_hidden` and `position` are never exposed.
 *
 * @mixin Pack
 */
class PackResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var Pack $p */
        $p = $this->resource;

        return [
            'id' => $p->id,
            'title' => $p->title,
            'seats' => $p->seats,
            'image' => $p->imageUrl('full') ? ['url' => $p->imageUrl('full'), 'card' => $p->imageUrl('card'), 'alt' => (string) $p->image_alt] : null,
            'items' => array_values($p->items ?? []),
            'note' => $p->note,
            'cta_label' => $p->cta_label,
        ];
    }
}
