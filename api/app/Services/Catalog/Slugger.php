<?php

namespace App\Services\Catalog;

use Illuminate\Database\Eloquent\Model;

/** Bulgarian streamlined-system transliteration and unique URL slugs. */
class Slugger
{
    private const MAP = [
        'а' => 'a', 'б' => 'b', 'в' => 'v', 'г' => 'g', 'д' => 'd', 'е' => 'e', 'ж' => 'zh', 'з' => 'z',
        'и' => 'i', 'й' => 'y', 'к' => 'k', 'л' => 'l', 'м' => 'm', 'н' => 'n', 'о' => 'o', 'п' => 'p',
        'р' => 'r', 'с' => 's', 'т' => 't', 'у' => 'u', 'ф' => 'f', 'х' => 'h', 'ц' => 'ts', 'ч' => 'ch',
        'ш' => 'sh', 'щ' => 'sht', 'ъ' => 'a', 'ь' => 'y', 'ю' => 'yu', 'я' => 'ya',
    ];

    private const MAX_LENGTH = 120;

    /** Cyrillic to Latin, lowercase. A word-final "ия" becomes "ia" ("Гаранция" → "garantsia"). */
    public function transliterate(string $text): string
    {
        $text = mb_strtolower($text);
        $text = preg_replace('/ия(?![\p{L}\p{N}])/u', 'ia', $text);

        return strtr($text, self::MAP);
    }

    public function slugify(string $text): string
    {
        $slug = preg_replace('/[^a-z0-9]+/', '-', $this->transliterate($text));
        $slug = trim($slug, '-');

        if (strlen($slug) > self::MAX_LENGTH) {
            $cut = substr($slug, 0, self::MAX_LENGTH + 1);
            $dash = strrpos($cut, '-');
            // Cut at a dash boundary when there is one, otherwise hard.
            $slug = $dash !== false && $dash > 0 ? substr($cut, 0, $dash) : substr($slug, 0, self::MAX_LENGTH);
            $slug = trim($slug, '-');
        }

        return $slug;
    }

    /** `slugify(name)-sku`, e.g. `lenovo-thinkpad-e16-gen-2-16-ax-1001`. */
    public function productSlug(string $name, string $sku): string
    {
        return trim($this->slugify($name).'-'.$this->slugify($sku), '-');
    }

    /**
     * The base, or base-2, base-3 … until the `slug` column of $modelClass has no other row with it.
     *
     * @param  class-string<Model>  $modelClass
     */
    public function uniqueSlug(string $base, string $modelClass, ?int $ignoreId = null): string
    {
        $base = $base === '' ? 'item' : $base;
        $slug = $base;
        $n = 2;

        while ($this->taken($slug, $modelClass, $ignoreId)) {
            $slug = $base.'-'.$n++;
        }

        return $slug;
    }

    /** @param  class-string<Model>  $modelClass */
    private function taken(string $slug, string $modelClass, ?int $ignoreId): bool
    {
        return $modelClass::query()
            ->where('slug', $slug)
            ->when($ignoreId !== null, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->exists();
    }
}
