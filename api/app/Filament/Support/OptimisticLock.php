<?php

namespace App\Filament\Support;

use Filament\Forms\Components\Hidden;
use Filament\Support\Exceptions\Halt;
use Illuminate\Database\Eloquent\Model;

/**
 * Optimistic locking for Filament Edit pages (products, orders, inquiries).
 *
 * 1. Put `OptimisticLock::field()` in the resource form (a hidden `lock_updated_at`).
 * 2. `use OptimisticLock;` in the EditRecord page.
 *
 * The page fills the field with the record's token when it loads. On save it compares it with the database;
 * if someone saved in between, nothing is written and a persistent notification with "Презареди" appears.
 * The trait defines `beforeSave()` and `mutateFormDataBeforeFill()`; a page that needs its own must call
 * `$this->assertFresh(...)` / `$this->withLockToken(...)` from there.
 * For custom actions and modals (orders, inquiries) call `$this->assertFresh($record, $expectedToken)`.
 * Outside Filament use OptimisticLockGuard directly. (The static helpers live there because calling static
 * members on a trait directly is deprecated in PHP 8.)
 *
 * Tables using this must have `timestampsTz(6)` and the model `HasMicrosecondTimestamps`, otherwise saves
 * within the same second share a token.
 */
trait OptimisticLock
{
    public static function field(): Hidden
    {
        return Hidden::make('lock_updated_at')->dehydrated(false);
    }

    /** @param array<string, mixed> $data */
    protected function withLockToken(array $data): array
    {
        $data['lock_updated_at'] = OptimisticLockGuard::token($this->getRecord());

        return $data;
    }

    /** @param array<string, mixed> $data */
    protected function mutateFormDataBeforeFill(array $data): array
    {
        return $this->withLockToken($data);
    }

    protected function beforeSave(): void
    {
        $this->assertFresh($this->getRecord(), $this->data['lock_updated_at'] ?? null);
    }

    /** Stops the current save or action with the standard notification when the record changed meanwhile. */
    protected function assertFresh(Model $record, ?string $expected): void
    {
        try {
            OptimisticLockGuard::assertFresh($record, $expected);
        } catch (StaleRecordException $e) {
            $e->notification()->send();

            throw new Halt;
        }
    }
}
