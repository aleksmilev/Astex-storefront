<?php

namespace App\Filament\Support;

use Illuminate\Database\Eloquent\Model;

/**
 * Builds the `changes` payload of an audit entry from a model's pending changes: `{field: {from, to}}`.
 * Call it after fill()/before save() (it reads getDirty()), or after save() with `wasChanged()` via $afterSave.
 */
final class AuditsChanges
{
    /** Never recorded: noise or secrets. */
    private const EXCLUDED = ['updated_at', 'password', 'remember_token', 'search_vector'];

    /**
     * @param  list<string>|null  $only  Restrict to these attributes
     * @return array<string, array{from: mixed, to: mixed}>
     */
    public static function diff(Model $model, ?array $only = null, bool $afterSave = false): array
    {
        $changed = $afterSave ? $model->getChanges() : $model->getDirty();
        $changes = [];

        foreach ($changed as $field => $to) {
            if (in_array($field, self::EXCLUDED, true) || ($only !== null && ! in_array($field, $only, true))) {
                continue;
            }

            $changes[$field] = [
                'from' => $afterSave ? ($model->getPrevious()[$field] ?? null) : $model->getOriginal($field),
                'to' => $to,
            ];
        }

        return $changes;
    }
}
