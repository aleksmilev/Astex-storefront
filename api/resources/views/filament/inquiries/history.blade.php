@php
    $record = $getRecord();
    $events = $record->events()->get();
    $label = fn (?string $code): string => filled($code) ? (\App\Enums\InquiryStatus::tryFrom($code)?->label() ?? $code) : '';
@endphp
@if ($events->isEmpty())
    <p class="astex-muted">Все още няма записи.</p>
@else
    <ul class="astex-history">
        @foreach ($events as $event)
            @php
                $what = $event->type === 'note'
                    ? 'Бележката е променена'
                    : (filled($event->from) ? $label($event->from).' → '.$label($event->to) : '→ '.$label($event->to));
            @endphp
            <li>{{ \App\Support\SofiaDate::format($event->created_at) }} · {{ $event->by_name }} · {{ $what }}</li>
        @endforeach
    </ul>
@endif
