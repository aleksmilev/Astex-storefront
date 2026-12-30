**Доставка:** {{ $order->delivery_method->label() }}<br>
@if ($order->isPickup())
Вземане от офис: {!! \App\Support\MailText::plain($officeAddress) !!}<br>
@else
{!! \App\Support\MailText::plain($order->city) !!}, {!! \App\Support\MailText::plain($order->address) !!}<br>
@endif
@if (filled($order->company))
**Фирма:** {!! \App\Support\MailText::plain($order->company) !!}<br>
@endif
@if (filled($order->eik))
**ЕИК:** {{ $order->eik }}<br>
@endif
@if (filled($order->notes))

Допълнителна информация:

<x-mail::panel>
{!! \App\Support\MailText::plain($order->notes) !!}
</x-mail::panel>
@endif
