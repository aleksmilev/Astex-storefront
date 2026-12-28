@php
    $show = fn ($v) => is_array($v) ? json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : (is_bool($v) ? ($v ? 'да' : 'не') : ($v === null ? '—' : (string) $v));
@endphp
<div class="astex-audit-changes">
    <p>{{ \App\Filament\Support\AuditLabels::action($record->action) }} · {{ \App\Filament\Support\AuditLabels::entityType($record->entity_type) }}@if ($record->entity_id) · {{ $record->entity_id }}@endif</p>
    <p>{{ $record->admin_name }} · {{ \App\Support\SofiaDate::format($record->created_at) }}@if ($record->ip) · {{ $record->ip }}@endif</p>
    @if (! empty($record->changes))
        <table>
            <thead><tr><th>Поле</th><th>Преди</th><th>След</th></tr></thead>
            <tbody>
                @foreach ($record->changes as $field => $change)
                    <tr>
                        <td>{{ $field }}</td>
                        <td>{{ $show($change['from'] ?? null) }}</td>
                        <td>{{ $show($change['to'] ?? null) }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @else
        <p>Няма записани промени.</p>
    @endif
</div>
