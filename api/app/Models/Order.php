<?php

namespace App\Models;

use App\Enums\DeliveryMethod;
use App\Enums\OrderStatus;
use App\Filament\Support\NavBadge;
use App\Models\Concerns\HasMicrosecondTimestamps;
use App\Support\SofiaDate;
use Database\Factories\OrderFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A placed order: an immutable snapshot of what was bought (items, prices, totals) plus the processing fields
 * staff fill in. Created by OrderPlacer; `updated_at` is the optimistic-lock token of the admin form.
 * Money is integer EUR cents, excluding VAT unless the column says otherwise.
 */
#[Fillable([
    'number', 'customer_id', 'status',
    'customer_name', 'company', 'eik', 'email', 'phone',
    'delivery_method', 'city', 'address', 'notes',
    'subtotal_cents', 'shipping_cents', 'vat_cents', 'total_cents', 'vat_rate_bp', 'vat_shown',
    'terms_accepted_at',
    'shipment_ref', 'proforma_number', 'is_paid', 'paid_on', 'admin_note',
    'idempotency_key', 'owner_token',
])]
class Order extends Model
{
    /** @use HasFactory<OrderFactory> */
    use HasFactory;

    use HasMicrosecondTimestamps;

    protected static function booted(): void
    {
        // The «Поръчки» navigation badge counts new orders; drop its cached count when one changes.
        $forget = fn () => NavBadge::forget('orders.placed');
        static::saved($forget);
        static::deleted($forget);
    }

    protected function casts(): array
    {
        return [
            'status' => OrderStatus::class,
            'delivery_method' => DeliveryMethod::class,
            'subtotal_cents' => 'integer',
            'shipping_cents' => 'integer',
            'vat_cents' => 'integer',
            'total_cents' => 'integer',
            'vat_rate_bp' => 'integer',
            'vat_shown' => 'boolean',
            'is_paid' => 'boolean',
            'paid_on' => 'date:Y-m-d',
            'terms_accepted_at' => 'immutable_datetime',
            'created_at' => 'immutable_datetime',
        ];
    }

    /** @return BelongsTo<Customer, $this> The signed-in customer who placed it, if any. */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    /** @return HasMany<OrderItem, $this> */
    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class)->orderBy('position')->orderBy('id');
    }

    /**
     * History, newest first.
     *
     * @return HasMany<OrderEvent, $this>
     */
    public function events(): HasMany
    {
        return $this->hasMany(OrderEvent::class)->orderByDesc('created_at')->orderByDesc('id');
    }

    /** Σ qty of all lines. */
    public function itemsQty(): int
    {
        // Lists load the sum in the same query (`withSum('items as items_qty_sum', 'qty')`).
        if (array_key_exists('items_qty_sum', $this->attributes)) {
            return (int) $this->attributes['items_qty_sum'];
        }

        if ($this->relationLoaded('items')) {
            return (int) $this->items->sum('qty');
        }

        return (int) $this->items()->reorder()->sum('qty');
    }

    public function isPickup(): bool
    {
        return $this->delivery_method === DeliveryMethod::Pickup;
    }

    /**
     * Rule 33 (port of `searchOrder`). A leading `#` is ignored and the text is lower-cased with Bulgarian rules.
     * One to seven digits match the start of the number's digits; any text also matches as a substring of the
     * number, name, company, email, phone (with and without spaces) and the names and SKUs of the items.
     * An empty search matches everything.
     *
     * @param  Builder<Order>  $query
     */
    public function scopeSearch(Builder $query, ?string $term): void
    {
        $term = mb_strtolower(ltrim(trim((string) $term), '#'));
        $term = trim($term);

        if ($term === '') {
            return;
        }

        $compact = preg_replace('/\s+/u', '', $term) ?? $term;
        $like = '%'.self::escapeLike($term).'%';
        $compactLike = '%'.self::escapeLike($compact).'%';
        $prefixLength = mb_strlen((string) config('shop.order_prefix'));

        $query->where(function (Builder $q) use ($term, $like, $compactLike, $prefixLength) {
            if (preg_match('/^\d{1,7}$/', $term) === 1) {
                $q->orWhereRaw('substr("orders"."number", ?) like ?', [$prefixLength + 1, self::escapeLike($term).'%']);
            }

            foreach (['number', 'customer_name', 'company', 'email', 'phone'] as $column) {
                $q->orWhere($column, 'ilike', $like);
            }
            $q->orWhereRaw("replace(\"orders\".\"phone\", ' ', '') ilike ?", [$compactLike]);

            $q->orWhereExists(function ($sub) use ($like) {
                $sub->selectRaw('1')->from('order_items')
                    ->whereColumn('order_items.order_id', 'orders.id')
                    ->where(fn ($w) => $w->where('order_items.name', 'ilike', $like)->orWhere('order_items.sku', 'ilike', $like));
            });
        });
    }

    /**
     * Orders created on or between two Europe/Sofia calendar dates (`YYYY-MM-DD`, both optional, both inclusive).
     *
     * @param  Builder<Order>  $query
     */
    public function scopeCreatedBetweenSofia(Builder $query, ?string $from, ?string $to): void
    {
        if ($from !== null && $from !== '') {
            $query->where('orders.created_at', '>=', SofiaDate::startOfDayUtc($from));
        }
        if ($to !== null && $to !== '') {
            $query->where('orders.created_at', '<=', SofiaDate::endOfDayUtc($to));
        }
    }

    private static function escapeLike(string $text): string
    {
        return addcslashes($text, '\\%_');
    }
}
