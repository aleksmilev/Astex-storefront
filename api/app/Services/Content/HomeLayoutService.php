<?php

namespace App\Services\Content;

use App\Models\Admin;
use App\Models\HomeProductListItem;
use App\Models\HomeSection;
use App\Models\Product;
use App\Services\Audit\AuditLogger;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The home page layout: order and visibility of the 7 sections, and the `featured` (section top) and
 * `popular` (section promo) product lists. Saved explicitly as a whole; last write wins.
 */
class HomeLayoutService
{
    public const LISTS = ['featured', 'popular'];

    public const MAX_PER_LIST = 12;

    public function __construct(
        private readonly ContentCache $cache,
        private readonly AuditLogger $audit,
    ) {}

    /**
     * Raw layout for admin screens and the API. List ids may include archived products.
     *
     * @return array{sections: list<array{key: string, label: string, visible: bool}>, featured: list<int>, popular: list<int>}
     */
    public function layout(): array
    {
        $labels = config('content.home_sections');
        $rows = HomeSection::query()->orderBy('position')->get()->keyBy('key');

        $sections = [];
        foreach ($rows as $key => $row) {
            if (isset($labels[$key])) {
                $sections[] = ['key' => $key, 'label' => $labels[$key], 'visible' => $row->is_visible];
            }
        }
        // A section missing from the table (not seeded yet) is shown at the end.
        foreach ($labels as $key => $label) {
            if (! $rows->has($key)) {
                $sections[] = ['key' => $key, 'label' => $label, 'visible' => true];
            }
        }

        $lists = ['featured' => [], 'popular' => []];
        foreach (HomeProductListItem::query()->orderBy('list')->orderBy('position')->get() as $item) {
            $lists[$item->list][] = $item->product_id;
        }

        return ['sections' => $sections] + $lists;
    }

    /**
     * @param  list<string>  $sections  all 7 keys in the new order
     * @param  list<string>  $hidden  keys of the hidden sections
     * @param  list<int>  $featured  product ids in order
     * @param  list<int>  $popular  product ids in order
     * @return bool whether anything changed
     *
     * @throws ValidationException errors keyed `featured` and `popular`
     */
    public function save(array $sections, array $hidden, array $featured, array $popular, Admin $by): bool
    {
        $keys = array_keys(config('content.home_sections'));

        if (count($sections) !== count($keys) || array_diff($keys, $sections) !== [] || count(array_unique($sections)) !== count($sections)) {
            throw new \InvalidArgumentException('Sections must be a permutation of the 7 home sections.');
        }

        $lists = ['featured' => array_map('intval', array_values($featured)), 'popular' => array_map('intval', array_values($popular))];
        $current = $this->layout();
        $this->validateLists($lists, $current);

        $hidden = array_values(array_intersect($sections, $hidden));
        $new = [
            'order' => array_values($sections),
            'hidden' => $hidden,
            'featured' => $lists['featured'],
            'popular' => $lists['popular'],
        ];
        $old = [
            'order' => array_column($current['sections'], 'key'),
            'hidden' => array_column(array_filter($current['sections'], fn ($s) => ! $s['visible']), 'key'),
            'featured' => $current['featured'],
            'popular' => $current['popular'],
        ];

        if ($new === $old) {
            return false;
        }

        DB::transaction(function () use ($new, $by) {
            foreach ($new['order'] as $i => $key) {
                HomeSection::updateOrCreate(['key' => $key], ['position' => $i + 1, 'is_visible' => ! in_array($key, $new['hidden'], true)]);
            }

            HomeProductListItem::query()->delete();
            foreach (self::LISTS as $list) {
                foreach ($new[$list] as $i => $productId) {
                    HomeProductListItem::create(['list' => $list, 'product_id' => $productId, 'position' => $i + 1]);
                }
            }

            $this->audit->log('update', 'home', null, 'Редактирана начална страница', admin: $by);
        });

        $this->cache->bump();

        return true;
    }

    /** Removes a product from both lists, closing the gaps in the order (used when it is archived). */
    public function removeProduct(int $productId): void
    {
        $lists = HomeProductListItem::query()->where('product_id', $productId)->pluck('list');

        if ($lists->isEmpty()) {
            return;
        }

        DB::transaction(function () use ($productId, $lists) {
            HomeProductListItem::query()->where('product_id', $productId)->delete();

            foreach ($lists->unique() as $list) {
                HomeProductListItem::query()->where('list', $list)->orderBy('position')->get()
                    ->each(fn (HomeProductListItem $item, int $i) => $item->position === $i + 1 ?: $item->update(['position' => $i + 1]));
            }
        });

        $this->cache->bump();
    }

    /**
     * @param  array<string, list<int>>  $lists
     * @param  array{featured: list<int>, popular: list<int>}  $current
     */
    private function validateLists(array $lists, array $current): void
    {
        $errors = [];

        foreach ($lists as $list => $ids) {
            if (count($ids) > self::MAX_PER_LIST) {
                $errors[$list] = ['Най-много 12 продукта в списък.'];

                continue;
            }

            if (count(array_unique($ids)) !== count($ids)) {
                $errors[$list] = ['Продуктът вече е в списъка.'];

                continue;
            }

            // Entries that are already in the list may stay even if archived (demo behaviour); new ones may not.
            $added = array_diff($ids, $current[$list]);
            $found = Product::query()->whereIn('id', $added)->pluck('is_archived', 'id');

            foreach ($added as $id) {
                if (! $found->has($id)) {
                    $errors[$list] = ['Продуктът не съществува.'];
                    break;
                }
                if ($found[$id]) {
                    $errors[$list] = ['Архивиран продукт не може да се добавя в списъка.'];
                    break;
                }
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }
}
