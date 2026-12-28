<?php

namespace App\Filament\Support;

use Filament\Actions\Action;
use Filament\Notifications\Notification;
use RuntimeException;

/** The record was saved by someone else after this form was loaded. */
class StaleRecordException extends RuntimeException
{
    public const MESSAGE = 'Записът е променен от друг потребител. Презаредете и опитайте отново.';

    public function __construct()
    {
        parent::__construct(self::MESSAGE);
    }

    /** The persistent warning every screen shows, with a "Презареди" button that reloads the page. */
    public function notification(): Notification
    {
        return Notification::make()
            ->title(self::MESSAGE)
            ->danger()
            ->persistent()
            ->actions([
                Action::make('reload')
                    ->label('Презареди')
                    ->button()
                    ->extraAttributes(['x-on:click' => 'window.location.reload()']),
            ]);
    }
}
