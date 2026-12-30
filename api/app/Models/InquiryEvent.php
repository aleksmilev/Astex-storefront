<?php

namespace App\Models;

use Database\Factories\InquiryEventFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A history line: a status change (`from` → `to`) or a changed internal note. `by_name` is a snapshot. */
#[Fillable(['inquiry_id', 'type', 'from', 'to', 'admin_id', 'by_name', 'created_at'])]
class InquiryEvent extends Model
{
    /** @use HasFactory<InquiryEventFactory> */
    use HasFactory;

    public $timestamps = false;

    protected function casts(): array
    {
        return ['created_at' => 'immutable_datetime'];
    }

    /** @return BelongsTo<Inquiry, $this> */
    public function inquiry(): BelongsTo
    {
        return $this->belongsTo(Inquiry::class);
    }

    /** @return BelongsTo<Admin, $this> */
    public function admin(): BelongsTo
    {
        return $this->belongsTo(Admin::class);
    }
}
