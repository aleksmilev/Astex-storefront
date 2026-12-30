<x-mail::message>
# Здравейте, {!! \App\Support\MailText::plain($order->customer_name) !!},

Получихме вашата поръчка **{{ $order->number }}** от {{ $received }}.

@include('mail.orders.items', ['rows' => $rows])

@include('mail.orders.totals')

@include('mail.orders.delivery')

## Какво следва

1. Потвърждаваме наличността и срока.
2. Изпращаме проформа фактура с данни за плащане по банков път.
3. Доставяме до посочения адрес (или ви уведомяваме, че поръчката е готова за вземане).

С уважение,<br>
{{ $company }}<br>
Телефон: {{ $phone }}<br>
Имейл: {{ $email }}
</x-mail::message>
