<?php

namespace App\Services\Catalog;

/** Outcome of a catalog validator: the first failing rule, with the field and editor tab it belongs to. */
final readonly class ValidationResult
{
    private function __construct(
        public bool $ok,
        public ?string $message = null,
        public ?string $field = null,
        public ?string $tab = null,
    ) {}

    public static function ok(): self
    {
        return new self(true);
    }

    public static function fail(string $message, ?string $field = null, ?string $tab = null): self
    {
        return new self(false, $message, $field, $tab);
    }
}
