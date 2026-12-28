<?php

namespace Tests\Support\Lockable;

use App\Filament\Support\OptimisticLock;
use Filament\Forms\Components\TextInput;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;

class ThingResource extends Resource
{
    protected static ?string $model = Thing::class;

    public static function form(Schema $schema): Schema
    {
        return $schema->components([
            TextInput::make('name')->required(),
            OptimisticLock::field(),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table;
    }

    public static function getIndexUrl(array $parameters = [], bool $isAbsolute = true, ?string $panel = null, ?Model $tenant = null, bool $shouldGuessMissingParameters = false): string
    {
        return '/things';
    }

    public static function getPages(): array
    {
        return ['edit' => EditThing::route('/{record}/edit')];
    }
}
