<table class="astex-tiers">
    <tbody>
        @foreach ($tiers as [$min, $bp])
            <tr><th scope="row">{{ $min }}+ бр.</th><td>−{{ rtrim(rtrim(number_format($bp / 100, 2, ',', ''), '0'), ',') }} %</td></tr>
        @endforeach
    </tbody>
</table>
