<x-mail::message>
# Здравейте, {!! \App\Support\MailText::plain($inquiry->name) !!},

Благодарим ви за запитването. Номерът му е **{{ $inquiry->number }}**. Ще се свържем с вас до 1 работен ден.

@if ($inquiry->kind === \App\Enums\InquiryKind::Website)
Вид сайт: {{ $inquiry->site_type?->label() }}
@elseif ($inquiry->kind === \App\Enums\InquiryKind::Question && $inquiry->product)
Относно продукт: {!! \App\Support\MailText::plain($inquiry->product->name) !!} (Код: {{ $inquiry->product->sku }})
@elseif ($inquiry->kind === \App\Enums\InquiryKind::Contact)
Тема: {{ $inquiry->subject?->label() }}
@endif

@include('mail.inquiries.items', ['rows' => $rows, 'total' => $total])

@if (filled($inquiry->message))
Вашето съобщение:

<x-mail::panel>
{!! \App\Support\MailText::plain($inquiry->message) !!}
</x-mail::panel>
@endif

С уважение,<br>
{{ $company }}<br>
Телефон: {{ $phone }}<br>
Имейл: {{ $email }}
</x-mail::message>
