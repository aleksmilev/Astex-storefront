<?php

namespace App\Services\Catalog;

use App\Models\Product;
use Illuminate\Database\Eloquent\Builder;

/**
 * Product search over `products.search_text`: every token must be a substring (case-insensitive, accents and
 * diacritics ignored). When nothing matches, a typo-tolerant retry uses trigram word similarity.
 */
class SearchService
{
    public const MAX_TOKENS = 8;

    public const MAX_TOKEN_LENGTH = 50;

    public const FUZZY_THRESHOLD = 0.5;

    /** @return list<string> */
    public function tokens(string $query): array
    {
        $text = \Normalizer::normalize(mb_strtolower(trim($query), 'UTF-8'), \Normalizer::FORM_KC);
        $tokens = preg_split('/\s+/u', (string) $text, -1, PREG_SPLIT_NO_EMPTY) ?: [];

        return array_map(fn (string $t) => mb_substr($t, 0, self::MAX_TOKEN_LENGTH), array_slice($tokens, 0, self::MAX_TOKENS));
    }

    /**
     * Strict AND of substring matches.
     *
     * @param  Builder<Product>  $q
     * @param  list<string>  $tokens
     */
    public function applyStrict(Builder $q, array $tokens): void
    {
        foreach ($tokens as $token) {
            $q->whereRaw("products.search_text LIKE '%' || astex_unaccent(?) || '%'", [$this->escapeLike($token)]);
        }
    }

    /**
     * Typo tolerance: tokens of 3+ characters need a trigram word similarity of at least 0.5, shorter ones stay strict.
     *
     * @param  Builder<Product>  $q
     * @param  list<string>  $tokens
     */
    public function applyFuzzy(Builder $q, array $tokens): void
    {
        foreach ($tokens as $token) {
            if (mb_strlen($token) >= 3) {
                $q->whereRaw('word_similarity(astex_unaccent(?), products.search_text) >= ?', [$token, self::FUZZY_THRESHOLD]);
            } else {
                $q->whereRaw("products.search_text LIKE '%' || astex_unaccent(?) || '%'", [$this->escapeLike($token)]);
            }
        }
    }

    /**
     * Relevance order: exact SKU first, then ts_rank_cd of the prefix query, then id.
     *
     * @param  Builder<Product>  $q
     * @param  list<string>  $tokens
     */
    public function applyRanking(Builder $q, string $query, array $tokens): void
    {
        $q->orderByRaw('(lower(products.sku) = ?) desc', [mb_strtolower(trim($query), 'UTF-8')]);

        if ($tsQuery = $this->tsQuery($tokens)) {
            $q->orderByRaw("ts_rank_cd(products.search_vector, to_tsquery('simple', astex_unaccent(?))) desc", [$tsQuery]);
        }
    }

    /** `tok1:* & tok2:*` with every tsquery operator character removed. */
    public function tsQuery(array $tokens): ?string
    {
        $parts = [];

        foreach ($tokens as $token) {
            $clean = trim((string) preg_replace('/[^\p{L}\p{N}_-]+/u', '', $token), '-');

            if ($clean !== '') {
                $parts[] = $clean.':*';
            }
        }

        return $parts === [] ? null : implode(' & ', $parts);
    }

    private function escapeLike(string $token): string
    {
        return addcslashes($token, '%_\\');
    }
}
