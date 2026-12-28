@php
    use App\Enums\DiscountStatus;

    $record = $getRecord();
    $price = $record->price();
@endphp
<div class="astex-chips">
    @if ($price->status === DiscountStatus::Active)
        <x-filament::badge color="info" size="sm">Промоция {{ $price->badge }}</x-filament::badge>
    @endif
    <x-filament::badge :color="$record->is_archived ? 'gray' : 'success'" size="sm">{{ $record->is_archived ? 'Архивиран' : 'Активен' }}</x-filament::badge>
    @unless ($record->in_stock)
        <x-filament::badge color="warning" size="sm">По заявка</x-filament::badge>
    @endunless
</div>
