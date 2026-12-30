<x-mail::table>
| Продукт | Брой | Ед. цена без ДДС | Стойност без ДДС |
| :------ | :--: | ---------------: | ---------------: |
@foreach ($rows as $row)
| {!! \App\Support\MailText::cell($row['item']->name) !!}@if ($row['options'] !== '') ({!! \App\Support\MailText::cell($row['options']) !!})@endif | {{ $row['item']->qty }} бр. | {{ $row['unit'] }} | {{ $row['line'] }} |
@endforeach
</x-mail::table>
