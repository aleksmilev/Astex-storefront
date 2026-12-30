<x-mail::message>
# Нова поръчка {{ $order->number }}

Получена на {{ $received }}.

- **Име:** {!! \App\Support\MailText::plain($order->customer_name) !!}
- **Имейл:** {!! \App\Support\MailText::plain($order->email) !!}
- **Телефон:** {!! \App\Support\MailText::plain($order->phone) !!}
@if ($order->customer_id)
- **Клиентски профил:** да
@endif

@include('mail.orders.items', ['rows' => $rows])

@include('mail.orders.totals')

@include('mail.orders.delivery')

<x-mail::button :url="$adminUrl">
Отвори в админ панела
</x-mail::button>
</x-mail::message>
