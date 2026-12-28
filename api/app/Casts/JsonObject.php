<?php

namespace App\Casts;

use Illuminate\Contracts\Database\Eloquent\CastsAttributes;
use Illuminate\Contracts\Database\Eloquent\ComparesCastableAttributes;
use Illuminate\Database\Eloquent\Model;

/**
 * A JSON column that always holds an object. PHP would encode an empty array as `[]`, which the search
 * trigger and facet queries reject. Values compare semantically, because PostgreSQL's jsonb hands back
 * its own key order and spacing, which would otherwise make every untouched row look dirty.
 *
 * @implements CastsAttributes<array<string, mixed>, array<string, mixed>|null>
 */
class JsonObject implements CastsAttributes, ComparesCastableAttributes
{
    public function get(Model $model, string $key, mixed $value, array $attributes): array
    {
        return $value === null ? [] : (json_decode($value, true) ?: []);
    }

    public function set(Model $model, string $key, mixed $value, array $attributes): string
    {
        return json_encode($value ?: new \stdClass, JSON_UNESCAPED_UNICODE);
    }

    public function compare(Model $model, string $key, mixed $value, mixed $firstValue): bool
    {
        $decode = fn ($v) => is_string($v) ? (json_decode($v, true) ?: []) : ($v ?: []);

        return $decode($value) == $decode($firstValue);
    }
}
