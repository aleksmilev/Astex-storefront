<?php

namespace App\Services\Catalog;

use RuntimeException;

/** A catalog write broke a validation or business rule. The message is Bulgarian and safe to show. */
class CatalogRuleException extends RuntimeException
{
    public function __construct(public readonly ValidationResult $result)
    {
        parent::__construct($result->message ?? 'Невалидни данни.');
    }

    public static function because(string $message, ?string $field = null, ?string $tab = null): self
    {
        return new self(ValidationResult::fail($message, $field, $tab));
    }

    public function field(): ?string
    {
        return $this->result->field;
    }

    public function tab(): ?string
    {
        return $this->result->tab;
    }
}
