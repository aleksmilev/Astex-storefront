<x-mail::message>
# Здравейте, {!! \App\Support\MailText::plain($order->customer_name) !!},

@if ($order->status === \App\Enums\OrderStatus::Confirmed)
Потвърдихме поръчката ви **{{ $order->number }}**. Ще получите проформа фактура с данни за плащане.
@if (filled($order->proforma_number))

Проформа №: {!! \App\Support\MailText::plain($order->proforma_number) !!}
@endif
@elseif ($order->status === \App\Enums\OrderStatus::Shipped)
Поръчката ви **{{ $order->number }}** е изпратена.
@if (filled($order->shipment_ref))

Номер на пратка: {!! \App\Support\MailText::plain($order->shipment_ref) !!}
@endif
@else
Поръчката ви **{{ $order->number }}** е отказана. Ако имате въпроси, свържете се с нас.
@endif

С уважение,<br>
{{ $company }}<br>
Телефон: {{ $phone }}<br>
Имейл: {{ $email }}
</x-mail::message>
