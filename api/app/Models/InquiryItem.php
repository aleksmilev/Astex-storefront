<?php

namespace App\Models;

use Database\Factories\InquiryItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One requested line of a quote inquiry, snapshotted when it was sent. A null `unit_base_cents` means "по оферта". */
#[Fillable([
    'inquiry_id', 'item_type', 'product_id', 'pack_id', 'name', 'sku', 'config',
    'options', 'qty', 'unit_base_cents', 'position',
])]
class InquiryItem extends Model
{
    /** @use HasFactory<InquiryItemFactory> */
    use HasFactory;

    public $timestamps = false;

    protected function casts(): array
    {
        return [
            'options' => 'array',
            'qty' => 'integer',
            'unit_base_cents' => 'integer',
        ];
    }

    /** @return BelongsTo<Inquiry, $this> */
    public function inquiry(): BelongsTo
    {
        return $this->belongsTo(Inquiry::class);
    }
}
