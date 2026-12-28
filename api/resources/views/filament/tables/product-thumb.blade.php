@php($image = $getRecord()->mainImage())
<div class="astex-thumb">
    @if ($image)
        <img src="{{ $image->url('thumb') }}" alt="{{ $image->alt }}" width="64" height="64" loading="lazy">
    @else
        <span>Няма снимка</span>
    @endif
</div>
