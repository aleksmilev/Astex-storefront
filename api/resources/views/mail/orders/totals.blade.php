<x-mail::table>
| | |
| :-- | --: |
| Стоки без ДДС | {{ $subtotal }} |
| Доставка | {{ $shipping }} |
| ДДС {{ $vatPercent }} % | {{ $vat }} |
| **Общо с ДДС** | **{{ $total }}** |
</x-mail::table>
