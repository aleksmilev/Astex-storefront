@php($p = $preview)
<div class="astex-price-preview" aria-live="polite">
    @if ($p['vat'])<p class="astex-muted">{{ $p['vat'] }}</p>@endif
    @if ($p['caption'])
        <div class="astex-price-line">
            <span class="astex-muted">{{ $p['caption'] }}</span>
            <strong>{{ $p['now'] }}</strong>
            @if ($p['regular'])<s>{{ $p['regular'] }}</s>@endif
            @if ($p['badge'])<span>{{ $p['badge'] }}</span>@endif
        </div>
    @endif
</div>
