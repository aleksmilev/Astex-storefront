<?php

namespace App\Services\Catalog;

use App\Enums\CategoryKind;
use App\Events\CategoryArchived;
use App\Events\CategoryRestored;
use App\Filament\Support\AuditsChanges;
use App\Jobs\GenerateImageVariants;
use App\Models\Admin;
use App\Models\Category;
use App\Models\CategoryAttribute;
use App\Models\CategoryGroup;
use App\Models\Product;
use App\Observers\CatalogObserver;
use App\Services\Audit\AuditLogger;
use Illuminate\Support\Facades\DB;

/**
 * Category writes (segment 04, rules 24–28). Categories use last-write-wins: there is no optimistic lock.
 * `attributes` and `complements` are synced only when present in the data (and the category is a listing).
 * Audit entries are written after the transaction commits, and only when something changed.
 */
class CategoryWriter
{
    private const AUDITED = [
        'name', 'category_group_id', 'kind', 'page_path', 'description', 'icon',
        'image_path', 'image_alt', 'meta_title', 'meta_description',
    ];

    public function __construct(
        private readonly CategoryValidator $validator,
        private readonly Slugger $slugger,
        private readonly AuditLogger $audit,
    ) {}

    /**
     * Creates (appended at the end of the order) or updates a category.
     *
     * @param  array<string, mixed>  $data
     *
     * @throws CatalogRuleException
     */
    public function save(array $data, ?Category $existing = null, ?Admin $by = null): Category
    {
        $data = $this->normalize($data);
        $result = $this->validator->validate($data, $existing);

        if (! $result->ok) {
            throw new CatalogRuleException($result);
        }

        [$category, $changes] = DB::transaction(function () use ($data, $existing) {
            $category = $existing ? Category::query()->whereKey($existing->getKey())->lockForUpdate()->firstOrFail() : new Category;
            $category->fill($this->columns($data));

            if (! $category->exists) {
                $category->position = (int) Category::query()->max('position') + 1;
            }

            $changes = $this->present(AuditsChanges::diff($category, self::AUDITED), $category);
            $changed = ! $category->exists || $category->isDirty();
            $category->save();

            if ($category->kind === CategoryKind::Listing) {
                if (array_key_exists('attributes', $data) && $this->syncAttributes($category, $data['attributes'])) {
                    $changes['attributes'] = ['from' => null, 'to' => 'променени'];
                }

                if (array_key_exists('complements', $data) && $this->syncComplements($category, $data['complements'])) {
                    $changes['complements'] = ['from' => null, 'to' => 'променени'];
                }
            }

            if ($category->image_path && blank($category->image_variants)) {
                DB::afterCommit(fn () => GenerateImageVariants::dispatch(Category::class, $category->getKey(), 'image_path', 'image_variants'));
            }

            return [$category, $changed || $changes !== [] ? $changes : null];
        });

        if ($existing === null) {
            $this->audit->log('create', 'category', (string) $category->getKey(), "Нова категория: {$category->name}", admin: $by);
        } elseif ($changes !== null) {
            $this->audit->log('update', 'category', (string) $category->getKey(), "Редактирана категория: {$category->name}", $changes, $by);
        }

        return $category->refresh();
    }

    public function archive(Category $category, ?Admin $by = null): void
    {
        $this->setArchived($category, true, $by);
    }

    public function restore(Category $category, ?Admin $by = null): void
    {
        $this->setArchived($category, false, $by);
    }

    /**
     * One global order, positions 1..n. Ids not listed keep their relative order after the listed ones.
     *
     * @param  list<int|string>  $ids
     */
    public function reorder(array $ids, ?Admin $by = null): void
    {
        $changed = DB::transaction(function () use ($ids) {
            $all = Category::query()->orderBy('position')->orderBy('id')->get()->keyBy('id');
            $ordered = collect($ids)->map(fn ($id) => (int) $id)->unique()->filter(fn (int $id) => $all->has($id))
                ->merge($all->keys()->diff($ids))->values();

            $changed = false;
            foreach ($ordered as $i => $id) {
                $category = $all[$id];
                if ($category->position !== $i + 1) {
                    $category->update(['position' => $i + 1]);
                    $changed = true;
                }
            }

            return $changed;
        });

        if ($changed) {
            $this->audit->log('reorder', 'category', null, 'Подредба на категориите', admin: $by);
        }
    }

    /**
     * Moves products from other categories into $to. Stored attribute values stay (hidden when the target does
     * not define them). Returns how many products moved.
     *
     * @param  list<int|string>  $productIds
     *
     * @throws CatalogRuleException
     */
    public function moveProducts(Category $to, array $productIds, ?Admin $by = null): int
    {
        if ($to->kind !== CategoryKind::Listing) {
            throw CatalogRuleException::because('Продукти могат да се преместват само в категория със списък с продукти.');
        }

        $skus = DB::transaction(function () use ($to, $productIds) {
            $products = Product::query()->whereIn('id', $productIds)->where('category_id', '!=', $to->getKey())->orderBy('id')->lockForUpdate()->get();
            $products->each->update(['category_id' => $to->getKey()]);

            return $products->pluck('sku')->all();
        });

        if ($skus !== []) {
            $this->audit->log('update', 'category', (string) $to->getKey(), "Редактирана категория: {$to->name}", ['moved_products' => ['from' => null, 'to' => $skus]], $by);
        }

        return count($skus);
    }

    private function setArchived(Category $category, bool $archived, ?Admin $by): void
    {
        $changed = DB::transaction(function () use ($category, $archived) {
            $locked = Category::query()->whereKey($category->getKey())->lockForUpdate()->firstOrFail();

            if ($locked->is_archived === $archived) {
                return false;
            }

            $locked->update(['is_archived' => $archived]);
            $category->setRawAttributes($locked->getAttributes(), true);
            DB::afterCommit(fn () => $archived ? CategoryArchived::dispatch($category) : CategoryRestored::dispatch($category));

            return true;
        });

        if ($changed) {
            $this->audit->log(
                $archived ? 'archive' : 'restore',
                'category',
                (string) $category->getKey(),
                ($archived ? 'Архивирана категория: ' : 'Възстановена категория: ').$category->name,
                admin: $by,
            );
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function normalize(array $data): array
    {
        foreach (['name', 'page_path', 'description', 'meta_title', 'meta_description', 'image_alt'] as $key) {
            if (array_key_exists($key, $data) && is_string($data[$key])) {
                $data[$key] = trim($data[$key]);
            }
        }

        $kind = $data['kind'] ?? null;
        $data['kind'] = $kind instanceof CategoryKind ? $kind->value : $kind;

        return $data;
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function columns(array $data): array
    {
        $blank = fn (string $key) => ($data[$key] ?? '') === '' ? null : $data[$key];
        $page = $data['kind'] === CategoryKind::Page->value;

        $columns = [
            'name' => $data['name'],
            'category_group_id' => (int) $data['category_group_id'],
            'kind' => $data['kind'],
            'page_path' => $page ? $data['page_path'] : null,
            'description' => $blank('description'),
            'icon' => $blank('icon'),
            'meta_title' => $blank('meta_title'),
            'meta_description' => $blank('meta_description'),
        ];

        if (array_key_exists('image_path', $data)) {
            $columns['image_path'] = $blank('image_path');
            $columns['image_alt'] = $columns['image_path'] ? $blank('image_alt') : null;
        }

        return $columns;
    }

    /**
     * @param  array<string, array{from: mixed, to: mixed}>  $changes
     * @return array<string, array{from: mixed, to: mixed}>
     */
    private function present(array $changes, Category $category): array
    {
        foreach ($changes as $field => $change) {
            foreach (['from', 'to'] as $side) {
                if ($change[$side] instanceof \BackedEnum) {
                    $changes[$field][$side] = $change[$side]->value;
                }
            }
        }

        if (isset($changes['category_group_id'])) {
            $changes['group'] = [
                'from' => CategoryGroup::query()->whereKey($changes['category_group_id']['from'])->value('name'),
                'to' => CategoryGroup::query()->whereKey($changes['category_group_id']['to'])->value('name'),
            ];
            unset($changes['category_group_id']);
        }

        return $changes;
    }

    /**
     * Existing rows are matched by id (their key never changes); rows missing from the data are removed (the
     * products keep their stored values, which readers ignore). Returns whether anything changed.
     *
     * @param  list<array<string, mixed>>  $attributes
     */
    private function syncAttributes(Category $category, array $attributes): bool
    {
        $existing = $category->attributeDefinitions()->get()->keyBy('id');
        $kept = [];
        $changed = false;

        foreach (array_values($attributes) as $i => $data) {
            $attribute = $existing->get($data['id'] ?? null);
            $values = [
                'label' => trim((string) $data['label']),
                'type' => $data['type'],
                'unit' => ($data['unit'] ?? '') === '' ? null : trim($data['unit']),
                'spec_group' => ($data['spec_group'] ?? '') === '' ? null : trim($data['spec_group']),
                'is_filterable' => (bool) ($data['is_filterable'] ?? false),
                'position' => $i + 1,
            ];

            if ($attribute === null) {
                $attribute = new CategoryAttribute(['category_id' => $category->getKey(), 'key' => trim((string) $data['key'])]);
            }

            $attribute->fill($values);
            $changed = $changed || ! $attribute->exists || $attribute->isDirty();
            $attribute->save();
            $kept[] = $attribute->getKey();
        }

        $removed = $existing->except($kept);
        $removed->each->delete();

        return $changed || $removed->isNotEmpty();
    }

    /** @param  list<int|string>  $ids */
    private function syncComplements(Category $category, array $ids): bool
    {
        $ids = array_values(array_unique(array_map('intval', $ids)));
        $before = $category->complements()->pluck('categories.id')->map(fn ($id) => (int) $id)->all();

        $category->complements()->sync(collect($ids)->mapWithKeys(fn (int $id, int $i) => [$id => ['position' => $i + 1]])->all());
        CatalogObserver::bumpAfterCommit(); // pivot writes fire no model events

        return $before !== $ids;
    }

    /** `Процесор` → `protsesor`: the key suggested for a new attribute (the UI fills it from the label). */
    public function suggestKey(string $label): string
    {
        return substr(str_replace('-', '_', $this->slugger->slugify($label)), 0, 40);
    }
}
