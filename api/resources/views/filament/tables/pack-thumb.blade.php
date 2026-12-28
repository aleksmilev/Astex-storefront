@php($record = $getRecord())
<div class="astex-thumb">
    @if ($url = $record->imageUrl('thumb'))
        <img src="{{ $url }}" alt="{{ $record->image_alt }}" width="64" height="64" loading="lazy">
    @else
        <span>Няма снимка</span>
    @endif
</div>
