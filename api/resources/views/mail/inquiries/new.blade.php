<x-mail::message>
# {{ $inquiry->kind->label() }} {{ $inquiry->number }}

Получено на {{ $received }}.

- **Име:** {!! \App\Support\MailText::plain($inquiry->name) !!}
@if (filled($inquiry->company))
- **Фирма:** {!! \App\Support\MailText::plain($inquiry->company) !!}
@endif
- **Имейл:** {!! \App\Support\MailText::plain($inquiry->email) !!}
@if (filled($inquiry->phone))
- **Телефон:** {!! \App\Support\MailText::plain($inquiry->phone) !!}
@endif
@if ($inquiry->site_type)
- **Вид сайт:** {{ $inquiry->site_type->label() }}
@endif
@if ($inquiry->subject)
- **Тема:** {{ $inquiry->subject->label() }}
@endif
@if ($inquiry->product)
- **Продукт:** [{!! \App\Support\MailText::plain($inquiry->product->name) !!}]({{ $productUrl }}) (Код: {{ $inquiry->product->sku }})
@endif
@if ($inquiry->customer_id)
- **Клиентски профил:** да
@endif

@if (filled($inquiry->message))
<x-mail::panel>
{!! \App\Support\MailText::plain($inquiry->message) !!}
</x-mail::panel>
@endif

@include('mail.inquiries.items', ['rows' => $rows, 'total' => $total])

<x-mail::button :url="$adminUrl">
Отвори в админ панела
</x-mail::button>
</x-mail::message>
