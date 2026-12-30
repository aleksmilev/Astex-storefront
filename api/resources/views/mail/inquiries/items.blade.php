@if (count($rows) > 0)
<x-mail::table>
| Продукт | Брой | Ориентировъчна цена без ДДС |
| :------ | :--: | --------------------------: |
@foreach ($rows as $row)
| {!! \App\Support\MailText::cell($row['item']->name) !!}@if (filled($row['item']->config)) ({!! \App\Support\MailText::cell($row['item']->config) !!})@endif | {{ $row['item']->qty }} | {{ $row['line'] === null ? 'по оферта' : \App\Support\Money::format($row['line']) }} |
@endforeach
</x-mail::table>

**Ориентировъчна стойност без ДДС (с отстъпките за количество): {{ $total }}**

Окончателните цени се потвърждават с индивидуална оферта.
@endif
