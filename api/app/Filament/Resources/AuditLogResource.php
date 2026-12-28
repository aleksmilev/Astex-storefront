<?php

namespace App\Filament\Resources;

use App\Filament\Resources\AuditLogResource\Pages\ListAuditLogs;
use App\Filament\Support\AuditLabels;
use App\Filament\Support\Nav;
use App\Models\AuditLog;
use App\Support\SofiaDate;
use Filament\Actions\ViewAction;
use Filament\Forms\Components\DatePicker;
use Filament\Resources\Resource;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\Filter;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/** Read-only journal of admin actions ("Журнал"). Entries are immutable: no create, edit or delete. */
class AuditLogResource extends Resource
{
    protected static ?string $model = AuditLog::class;

    protected static ?string $navigationLabel = 'Журнал';

    protected static ?string $modelLabel = 'запис';

    protected static ?string $pluralModelLabel = 'Журнал';

    protected static string|\UnitEnum|null $navigationGroup = Nav::GROUP_ADMIN;

    protected static ?int $navigationSort = Nav::AUDIT_LOG;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-clipboard-document-list';

    public static function canCreate(): bool
    {
        return false;
    }

    public static function canEdit(Model $record): bool
    {
        return false;
    }

    public static function canDelete(Model $record): bool
    {
        return false;
    }

    public static function canDeleteAny(): bool
    {
        return false;
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                TextColumn::make('created_at')
                    ->label('Дата')
                    ->dateTime('d.m.y, H:i', config('shop.business_timezone'))
                    ->sortable(),
                TextColumn::make('admin_name')->label('Администратор')->searchable(),
                TextColumn::make('action')
                    ->label('Действие')
                    ->badge()
                    ->formatStateUsing(fn (string $state): string => AuditLabels::action($state)),
                TextColumn::make('entity_type')
                    ->label('Обект')
                    ->formatStateUsing(fn (string $state, AuditLog $record): string => AuditLabels::entityType($state).($record->entity_id ? ' · '.$record->entity_id : '')),
                TextColumn::make('summary')->label('Описание')->wrap()->searchable(),
            ])
            ->defaultSort('created_at', 'desc')
            ->defaultPaginationPageOption(50)
            ->paginationPageOptions([50])
            ->filters([
                SelectFilter::make('admin_id')->label('Администратор')->relationship('admin', 'name'),
                SelectFilter::make('entity_type')->label('Обект')->options(AuditLabels::ENTITY_TYPES),
                Filter::make('period')
                    ->schema([
                        DatePicker::make('from')->label('От дата')->timezone(config('shop.business_timezone')),
                        DatePicker::make('until')->label('До дата')->timezone(config('shop.business_timezone')),
                    ])
                    ->query(fn (Builder $query, array $data): Builder => $query
                        ->when($data['from'] ?? null, fn (Builder $q, string $date) => $q->where('created_at', '>=', SofiaDate::startOfDayUtc(substr($date, 0, 10))))
                        ->when($data['until'] ?? null, fn (Builder $q, string $date) => $q->where('created_at', '<=', SofiaDate::endOfDayUtc(substr($date, 0, 10)))))
                    ->indicateUsing(function (array $data): array {
                        $indicators = [];
                        if ($data['from'] ?? null) {
                            $indicators[] = 'От дата: '.SofiaDate::formatDate(substr($data['from'], 0, 10));
                        }
                        if ($data['until'] ?? null) {
                            $indicators[] = 'До дата: '.SofiaDate::formatDate(substr($data['until'], 0, 10));
                        }

                        return $indicators;
                    }),
            ])
            ->recordActions([
                ViewAction::make()
                    ->label('Преглед')
                    ->modalHeading(fn (AuditLog $record): string => $record->summary)
                    ->schema([])
                    ->modalContent(fn (AuditLog $record) => view('filament.audit.changes', ['record' => $record])),
            ])
            ->recordAction(ViewAction::class)
            ->emptyStateHeading('Все още няма записи.')
            ->emptyStateDescription(null);
    }

    public static function getPages(): array
    {
        return ['index' => ListAuditLogs::route('/')];
    }
}
