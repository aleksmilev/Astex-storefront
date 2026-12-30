@php
    $record = $getRecord();
    $value = app(\App\Services\Inquiries\InquiryValue::class);
    $rows = $value->lines($record->loadMissing('items'));
@endphp
<div style="overflow-x: auto;">
    <table class="astex-items">
        <thead>
            <tr>
                <th scope="col">Продукт</th>
                <th scope="col" class="num">Брой</th>
                <th scope="col" class="num">Прибл. стойност без ДДС</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($rows as $row)
                <tr>
                    <td>{{ $row['item']->name.(filled($row['item']->config) ? ' ('.$row['item']->config.')' : '') }}</td>
                    <td class="num">{{ $row['item']->qty }} бр.</td>
                    <td class="num">{{ $row['line'] === null ? 'по оферта' : \App\Support\Money::format($row['line']) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>
    <p class="astex-items-total">Ориентировъчна стойност без ДДС (с отстъпките за количество): {{ \App\Support\Money::format($value->total($record)) }}</p>
</div>
