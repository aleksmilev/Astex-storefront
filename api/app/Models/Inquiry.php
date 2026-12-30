<?php

namespace App\Models;

use App\Enums\ContactSubject;
use App\Enums\InquiryKind;
use App\Enums\InquiryStatus;
use App\Enums\SiteType;
use App\Filament\Support\NavBadge;
use App\Models\Concerns\HasMicrosecondTimestamps;
use Database\Factories\InquiryFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A lead from the storefront: a quote request, website request, product question or contact message.
 * Created by InquiryService; `updated_at` is the optimistic-lock token of the admin form.
 */
#[Fillable([
    'number', 'kind', 'status', 'name', 'company', 'email', 'phone', 'message',
    'site_type', 'subject', 'product_id', 'customer_id', 'admin_note',
])]
class Inquiry extends Model
{
    /** @use HasFactory<InquiryFactory> */
    use HasFactory;

    use HasMicrosecondTimestamps;

    protected static function booted(): void
    {
        // The «Запитвания» navigation badge counts new inquiries; drop its cached count when one changes.
        $forget = fn () => NavBadge::forget('requests.new');
        static::saved($forget);
        static::deleted($forget);
    }

    protected function casts(): array
    {
        return [
            'kind' => InquiryKind::class,
            'status' => InquiryStatus::class,
            'site_type' => SiteType::class,
            'subject' => ContactSubject::class,
            'created_at' => 'immutable_datetime',
        ];
    }

    /** @return BelongsTo<Customer, $this> The signed-in customer who sent it, if any. */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    /** @return HasMany<InquiryItem, $this> */
    public function items(): HasMany
    {
        return $this->hasMany(InquiryItem::class)->orderBy('position')->orderBy('id');
    }

    /**
     * History, newest first.
     *
     * @return HasMany<InquiryEvent, $this>
     */
    public function events(): HasMany
    {
        return $this->hasMany(InquiryEvent::class)->orderByDesc('created_at')->orderByDesc('id');
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
