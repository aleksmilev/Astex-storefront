<?php

namespace App\Services\Content;

use App\Models\InfoPage;

/**
 * Brings the terms, privacy and cookies pages of an existing database up to the current drafts in
 * `database/seeders/data/info-pages.json` (segment 16 rule 17) without overwriting what an admin wrote.
 *
 * A page counts as untouched while its title, lead and sections still hash to `seed_hash` (the hash of what a seeder
 * or this class last wrote). Pages seeded before `seed_hash` existed have none; they count as untouched when they
 * match the first drafts, listed in LEGACY_HASHES.
 */
class LegalDrafts
{
    public const KEYS = ['terms', 'privacy', 'cookies'];

    /** Hashes of the first drafts (segment 06), keyed by page key. */
    private const LEGACY_HASHES = [
        'terms' => 'b15e0866153bb4ba4cdfcd696131d810',
        'privacy' => '63056933233f93bd56eceb2c5bec6a09',
        'cookies' => '561e133733a6d70a5d2351296bac060b',
    ];

    public function __construct(private readonly ContentCache $cache) {}

    /**
     * Order-insensitive in the section keys (jsonb reorders them): only the values count.
     *
     * @param  list<array{heading: string, html: string}>  $sections
     */
    public static function hash(string $title, string $lead, array $sections): string
    {
        return md5(json_encode(
            [$title, $lead, array_map(fn (array $s) => [$s['heading'], $s['html']], $sections)],
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES,
        ));
    }

    /**
     * @return array<string, string> page key → `updated`, `current`, `edited` (skipped) or `missing`
     */
    public function update(bool $force = false): array
    {
        $rows = json_decode(file_get_contents(database_path('seeders/data/info-pages.json')), true, flags: JSON_THROW_ON_ERROR);
        $result = [];

        foreach ($rows as $row) {
            if (! in_array($row['key'], self::KEYS, true)) {
                continue;
            }

            $page = InfoPage::query()->where('key', $row['key'])->first();
            if (! $page) {
                $result[$row['key']] = 'missing';

                continue;
            }

            $newHash = self::hash($row['title'], $row['lead'], $row['sections']);
            $currentHash = self::hash($page->title, $page->lead, $page->sections);

            if ($currentHash === $newHash) {
                $page->update(['seed_hash' => $newHash]);
                $result[$row['key']] = 'current';

                continue;
            }

            $untouched = $currentHash === ($page->seed_hash ?? self::LEGACY_HASHES[$row['key']]);
            if (! $untouched && ! $force) {
                $result[$row['key']] = 'edited';

                continue;
            }

            $page->update([
                'title' => $row['title'],
                'lead' => $row['lead'],
                'sections' => $row['sections'],
                'seed_hash' => $newHash,
            ]);
            $result[$row['key']] = 'updated';
        }

        $this->cache->bump();

        return $result;
    }
}
