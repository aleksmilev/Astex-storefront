@php
    use App\Enums\DiscountStatus;
    use App\Support\Money;

    $record = $getRecord();
    $price = $record->price();
    $active = $price->status === DiscountStatus::Active;
@endphp
<div class="astex-price">
    <div>
        @if ($record->hasPricedOptions())<span class="astex-price-from">от </span>@endif
        <strong>{{ Money::format($price->selling) }}</strong>
        @if ($active)<s>{{ Money::format($price->regular) }}</s>@endif
    </div>
    <small>с ДДС {{ Money::format($price->sellingIncVat) }}</small>
</div>
