@php
    $record = $getRecord();
    $image = $record->image_path ? null : $record->products->map->mainImage()->filter()->first();
    $url = $record->image_path ? $record->imageUrl('thumb') : $image?->url('thumb');
@endphp
<div class="astex-thumb">
    @if ($url)
        <img src="{{ $url }}" alt="" width="64" height="64" loading="lazy">
    @else
        <x-filament::icon icon="heroicon-o-squares-2x2" class="h-6 w-6" />
    @endif
</div>
