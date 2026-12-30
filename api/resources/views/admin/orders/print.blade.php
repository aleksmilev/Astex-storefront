@php
    $money = fn (int $cents): string => \App\Support\Money::format($cents);
@endphp
<!DOCTYPE html>
<html lang="bg">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>Поръчка {{ $order->number }}</title>
    <style>
        body { font-family: system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; margin: 30px; color: #111; }
        h1 { margin: 0 0 6px; font-size: 22px; }
        p { margin: 4px 0; }
        table { width: 100%; border-collapse: collapse; margin: 18px 0 10px; }
        th, td { border: 1px solid #999; padding: 6px 8px; text-align: left; vertical-align: top; }
        th { background: #f0f0f0; }
        .num { text-align: right; white-space: nowrap; }
        .sku { color: #555; font-size: 12px; }
        .total { font-size: 18px; font-weight: 700; margin-top: 8px; }
        button { margin-top: 18px; padding: 8px 16px; font-size: 14px; cursor: pointer; }
        @media print { button { display: none; } }
    </style>
</head>
<body>
    <h1>Поръчка #{{ $order->number }}</h1>
    <p>Получена на {{ \App\Support\SofiaDate::format($order->created_at) }}</p>
    <p><strong>{{ $order->customer_name }}</strong>@if (filled($order->company)) · {{ $order->company }}@endif</p>
    <p>{{ collect([$order->phone, $order->email])->filter()->implode(' · ') }}</p>
    <p>{{ $order->delivery_method->label() }}: {{ $order->city }}@if (filled($order->address)), {{ $order->address }}@endif</p>

    <table>
        <thead>
            <tr>
                <th>Продукт</th>
                <th>Опции</th>
                <th class="num">Брой</th>
                <th class="num">Ед. цена без ДДС</th>
                <th class="num">Стойност</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($order->items as $item)
                @php($options = collect($item->options)->map(fn (array $o) => $o['label'].': '.$o['choice'])->implode(', '))
                <tr>
                    <td>{{ $item->name }}<div class="sku">{{ $item->sku }}</div></td>
                    <td>{{ $options !== '' ? $options : '—' }}</td>
                    <td class="num">{{ $item->qty }} бр.</td>
                    <td class="num">{{ $money($item->unit_cents) }}</td>
                    <td class="num">{{ $money($item->line_cents) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <p>Стоки: {{ $money($order->subtotal_cents) }} · Доставка: {{ $order->shipping_cents > 0 ? $money($order->shipping_cents) : 'Безплатно' }} · ДДС: {{ $money($order->vat_cents) }}</p>
    <p class="total">Общо с ДДС: {{ $money($order->total_cents) }}</p>

    <button type="button" onclick="window.print()">Печат</button>
    <script>window.addEventListener('load', function () { window.print(); });</script>
</body>
</html>
