@php($events = $getRecord()->events()->get())
@if ($events->isEmpty())
    <p class="astex-muted">Все още няма записи.</p>
@else
    <ul class="astex-history">
        @foreach ($events as $event)
            <li>{{ \App\Support\OrderEventText::line($event) }}</li>
        @endforeach
    </ul>
@endif
