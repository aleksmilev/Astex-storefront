<?php

namespace App\Services\Catalog;

use App\Models\Admin;
use App\Models\CategoryGroup;
use App\Services\Audit\AuditLogger;
use Illuminate\Support\Facades\DB;

/** The mega-menu groups can be renamed and reordered, never added or removed (segment 04, rule 24). */
class CategoryGroupWriter
{
    public function __construct(private readonly AuditLogger $audit) {}

    /**
     * @param  list<array{id: int|string, name: string}>  $groups  Every existing group, in the new order.
     *
     * @throws CatalogRuleException
     */
    public function saveAll(array $groups, ?Admin $by = null): void
    {
        $groups = array_values($groups);

        foreach ($groups as $group) {
            $name = trim((string) ($group['name'] ?? ''));

            if ($name === '' || mb_strlen($name) > 60) {
                throw CatalogRuleException::because('Името на групата е задължително (до 60 знака).', 'name');
            }
        }

        $changed = DB::transaction(function () use ($groups) {
            $existing = CategoryGroup::query()->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            $ids = array_map(fn (array $g) => (int) ($g['id'] ?? 0), $groups);

            if (count($ids) !== $existing->count() || count(array_unique($ids)) !== count($ids) || array_diff($ids, $existing->keys()->all()) !== []) {
                throw CatalogRuleException::because('Групите в менюто не могат да се добавят или премахват.');
            }

            $changed = false;
            foreach ($groups as $i => $data) {
                $group = $existing[(int) $data['id']]->fill(['name' => trim($data['name']), 'position' => $i + 1]);
                $changed = $changed || $group->isDirty();
                $group->save();
            }

            return $changed;
        });

        if ($changed) {
            $this->audit->log('update', 'category_group', null, 'Редактирани групи в менюто', admin: $by);
        }
    }
}
