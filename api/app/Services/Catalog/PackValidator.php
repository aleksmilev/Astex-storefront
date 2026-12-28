<?php

namespace App\Services\Catalog;

use App\Services\Catalog\Concerns\ChecksFields;

/** `validatePack` of demo/cms-core.js, in its order and wording, plus the note and button text limits. */
class PackValidator
{
    use ChecksFields;

    /** @param  array<string, mixed>  $data  name, title, seats, items [string], note, cta_label */
    public function validate(array $data): ValidationResult
    {
        foreach ([['name', 'Име', 100], ['title', 'Заглавие', 40], ['seats', 'Работни места', 60]] as [$field, $label, $max]) {
            if ($m = $this->textError($label, $data[$field] ?? null, $max)) {
                return ValidationResult::fail($m, $field);
            }
        }

        $items = array_values($data['items'] ?? []);

        if ($items === []) {
            return ValidationResult::fail('Добавете поне една точка.', 'items');
        }

        if (count($items) > 12) {
            return ValidationResult::fail('Допустими са най-много 12 точки.', 'items');
        }

        foreach ($items as $i => $item) {
            $item = (string) $item;

            if (trim($item) === '' || mb_strlen($item) > 160) {
                return ValidationResult::fail('Всяка точка трябва да е между 1 и 160 знака.', "items.$i");
            }
        }

        foreach ([['note', 'Бележка под списъка', 120], ['cta_label', 'Текст на бутона', 60]] as [$field, $label, $max]) {
            if ($m = $this->textError($label, $data[$field] ?? null, $max, false)) {
                return ValidationResult::fail($m, $field);
            }
        }

        if (mb_strlen((string) ($data['image_alt'] ?? '')) > 250) {
            return ValidationResult::fail('„Алтернативен текст“ е твърде дълъг.', 'image_alt');
        }

        return ValidationResult::ok();
    }
}
