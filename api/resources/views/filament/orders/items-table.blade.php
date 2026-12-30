@php
    $order = $getRecord();
    $items = $order->items()->get();
    $money = fn (int $cents): string => \App\Support\Money::format($cents);
@endphp
<div style="overflow-x: auto;">
    <table class="astex-items">
        <thead>
            <tr>
                <th scope="col">Продукт</th>
                <th scope="col">Опции</th>
                <th scope="col" class="num">Брой</th>
                <th scope="col" class="num">Ед. цена без ДДС</th>
                <th scope="col" class="num">Стойност</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($items as $item)
                @php($options = collect($item->options)->map(fn (array $o) => $o['label'].': '.$o['choice'])->implode(', '))
                <tr>
                    <td>{{ $item->name }}<br><span class="astex-muted">{{ $item->sku }}</span></td>
                    <td>{{ $options !== '' ? $options : '—' }}</td>
                    <td class="num">{{ $item->qty }} бр.</td>
                    <td class="num">{{ $money($item->unit_cents) }}</td>
                    <td class="num">{{ $money($item->line_cents) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>
    <dl class="astex-order-totals">
        <div><dt>Стоки без ДДС</dt><dd class="num">{{ $money($order->subtotal_cents) }}</dd></div>
        <div><dt>Доставка</dt><dd class="num">{{ $order->shipping_cents > 0 ? $money($order->shipping_cents) : 'Безплатно' }}</dd></div>
        <div><dt>ДДС {{ rtrim(rtrim(number_format($order->vat_rate_bp / 100, 2, ',', ''), '0'), ',') }} %</dt><dd class="num">{{ $money($order->vat_cents) }}</dd></div>
        <div class="astex-order-grand"><dt>Общо с ДДС</dt><dd class="num">{{ $money($order->total_cents) }}</dd></div>
    </dl>
</div>
