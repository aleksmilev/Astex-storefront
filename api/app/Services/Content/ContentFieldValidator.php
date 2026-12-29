<?php

namespace App\Services\Content;

use Illuminate\Validation\ValidationException;

/**
 * The demo's `check()` rules for one registry field (demo/admin/js/editor.js), in order, with its messages.
 * Also reused by info pages for their title, lead and headings.
 */
class ContentFieldValidator
{
    /** Trims; `long` values keep their line breaks, normalised to "\n". */
    public function normalize(string $value): string
    {
        return trim(str_replace(["\r\n", "\r"], "\n", $value));
    }

    /**
     * @param  array{label: string, type?: string, max: int}  $field
     * @return string|null the first error message, null when valid
     */
    public function check(array $field, string $value): ?string
    {
        $value = $this->normalize($value);
        $label = $field['label'];
        $type = $field['type'] ?? 'text';

        if ($value === '') {
            return "Попълнете „{$label}“.";
        }

        if (mb_strlen($value) > $field['max']) {
            return "„{$label}“ е твърде дълго.";
        }

        if ($type === 'email' && ! preg_match('/^\S+@\S+\.\S+$/uD', $value)) {
            return "Въведете валиден имейл за „{$label}“.";
        }

        if ($type === 'tel' && ! preg_match('/^[0-9 +\-()]{6,20}$/D', $value)) {
            return "Въведете валиден телефон за „{$label}“.";
        }

        if ($type === 'url' && ! preg_match('/^(https?:|mailto:|tel:|[A-Za-z0-9_\-.\/?=&%#]+$)/D', $value)) {
            return "Въведете валиден адрес за „{$label}“.";
        }

        return null;
    }

    /**
     * @param  array<string, string>  $values  key => raw value
     * @param  array<string, array{label: string, type?: string, max: int}>  $fields  key => definition
     *
     * @throws ValidationException errors keyed by field key
     */
    public function validate(array $values, array $fields): void
    {
        $errors = [];

        foreach ($values as $key => $value) {
            if (($message = $this->check($fields[$key], (string) $value)) !== null) {
                $errors[$key] = [$message];
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }
}
