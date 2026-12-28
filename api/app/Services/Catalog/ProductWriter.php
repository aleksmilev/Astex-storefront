<?php

namespace App\Services\Catalog;

use App\Enums\DiscountDisplay;
use App\Enums\DiscountKind;
use App\Events\ProductArchived;
use App\Events\ProductRestored;
use App\Filament\Support\AuditsChanges;
use App\Filament\Support\OptimisticLockGuard;
use App\Filament\Support\StaleRecordException;
use App\Jobs\GenerateImageVariants;
use App\Models\Admin;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\ProductOptionChoice;
use App\Models\ProductOptionGroup;
use App\Services\Audit\AuditLogger;
use App\Services\Media\ImageStorage;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Every product write (segment 04, rules 8–10, 12–13, 19–20). Filament and tests call this; nothing else
 * touches products, options or images. The form state shape is documented on {@see ProductValidator}, with an
 * optional `id` on option groups, choices and images, which keeps their ids stable across saves (baskets
 * will reference option choices). Rows without an id are created, existing rows missing from the state are removed.
 *
 * Audit and domain events are emitted after the transaction commits.
 */
class ProductWriter
{
    /** Scalar columns that appear in the audit `changes` of an edit. */
    private const AUDITED = [
        'name', 'brand_id', 'category_id', 'description', 'warranty', 'in_stock', 'price_cents',
        'discount_kind', 'discount_value', 'discount_display', 'discount_starts_on', 'discount_ends_on',
    ];

    public function __construct(
        private readonly ProductValidator $validator,
        private readonly AttributeValues $attributeValues,
        private readonly SkuService $skus,
        private readonly Slugger $slugger,
        private readonly AuditLogger $audit,
        private readonly ImageStorage $images,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     *
     * @throws CatalogRuleException
     */
    public function create(array $data, Admin $by, bool $duplicated = false): Product
    {
        $data = $this->normalize($data);
        $data['is_archived'] = false;
        $this->assertValid($data, null);

        $product = DB::transaction(function () use ($data) {
            $product = new Product($this->columns($data, null));
            $product->save();
            $this->syncOptions($product, $data['options']);
            $this->syncImages($product, $data['images']);

            return $product;
        });

        $this->audit->log(
            $duplicated ? 'duplicate' : 'create',
            'product',
            (string) $product->getKey(),
            ($duplicated ? 'Дублиран продукт: ' : 'Нов продукт: ').$product->name,
            admin: $by,
        );

        return $product->refresh();
    }

    /**
     * Saves the edit form. Nothing is written (and nothing audited) when nothing changed.
     *
     * @param  array<string, mixed>  $data
     * @param  string  $expectedUpdatedAt  The lock token the form was loaded with ({@see OptimisticLockGuard::token()}).
     *
     * @throws CatalogRuleException
     * @throws StaleRecordException
     */
    public function update(Product $product, array $data, string $expectedUpdatedAt, Admin $by): Product
    {
        $data = $this->normalize($data);

        [$locked, $changes] = DB::transaction(function () use ($product, $data, $expectedUpdatedAt) {
            $locked = Product::query()->whereKey($product->getKey())->lockForUpdate()->firstOrFail();
            OptimisticLockGuard::assertFresh($locked, $expectedUpdatedAt);

            // The SKU never changes and the archive state has its own actions.
            $data['sku'] = $locked->sku;
            $data['is_archived'] = $locked->is_archived;
            $this->assertValid($data, $locked);

            $optionsBefore = $this->optionsSnapshot($locked);
            $imagesBefore = $this->imagesSnapshot($locked);

            $locked->fill($this->columns($data, $locked));
            $brandBefore = $locked->getOriginal('brand_id');
            $categoryBefore = $locked->getOriginal('category_id');
            $changes = AuditsChanges::diff($locked, self::AUDITED);
            $productChanged = $locked->isDirty();

            $locked->save();
            $this->syncOptions($locked, $data['options']);
            $this->syncImages($locked, $data['images']);

            $locked->unsetRelation('optionGroups')->unsetRelation('images');

            foreach (['spec_lines', 'attribute_values'] as $field) {
                if ($locked->wasChanged($field)) {
                    $changes[$field] = ['from' => null, 'to' => 'променени'];
                }
            }
            if ($optionsBefore !== $this->optionsSnapshot($locked)) {
                $changes['options'] = ['from' => null, 'to' => 'променени'];
            }
            if ($imagesBefore !== $this->imagesSnapshot($locked)) {
                $changes['images'] = ['from' => null, 'to' => 'променени'];
            }

            if ($changes !== [] && ! $productChanged) {
                $locked->touch(); // only children changed: the lock token must still move on
            }

            return [$locked, $this->presentChanges($changes, $brandBefore, $categoryBefore, $locked)];
        });

        if ($changes !== []) {
            $this->audit->log('update', 'product', (string) $locked->getKey(), "Редактиран продукт: {$locked->name}", $changes, $by);
        }

        return $locked->refresh();
    }

    /** The edit-form state of a stored product (cents, ids included). The inverse of what `update` reads. */
    public function formData(Product $product): array
    {
        $product->loadMissing(['brand', 'images', 'optionGroups.choices']);

        return [
            'name' => $product->name,
            'sku' => $product->sku,
            'brand' => $product->brand->name,
            'category_id' => $product->category_id,
            'description' => $product->description,
            'warranty' => $product->warranty,
            'in_stock' => $product->in_stock,
            'is_archived' => $product->is_archived,
            'price_cents' => $product->price_cents,
            'discount' => [
                'on' => $product->discount_kind !== null,
                'kind' => $product->discount_kind?->value,
                'value' => (int) $product->discount_value,
                'display' => ($product->discount_display ?? DiscountDisplay::Percent)->value,
                'starts_on' => $product->discount_starts_on?->format('Y-m-d'),
                'ends_on' => $product->discount_ends_on?->format('Y-m-d'),
            ],
            'images' => $product->images->map(fn (ProductImage $i) => [
                'id' => $i->id,
                'path' => $i->path,
                'alt' => $i->alt,
                'width' => $i->width,
                'height' => $i->height,
                'variants' => $i->variants,
            ])->all(),
            'options' => $product->optionGroups->map(fn (ProductOptionGroup $g) => [
                'id' => $g->id,
                'label' => $g->label,
                'choices' => $g->choices->map(fn (ProductOptionChoice $c) => [
                    'id' => $c->id,
                    'label' => $c->label,
                    'extra_cents' => $c->extra_cents,
                ])->all(),
            ])->all(),
            'spec_lines' => $product->spec_lines ?? [],
            'attribute_values' => $product->attribute_values,
        ];
    }

    /**
     * Prefill for "Дублирай": nothing is saved. Name gets " (копие)", the SKU `copySku`, the product is not
     * archived, ids are dropped (the new product gets its own rows), images keep their files and variants.
     *
     * @return array<string, mixed>
     */
    public function duplicateData(Product $product): array
    {
        $data = $this->formData($product);

        $data['name'] .= ' (копие)';
        $data['sku'] = $this->skus->copySku($product->sku);
        $data['is_archived'] = false;
        $data['images'] = array_map(fn (array $i) => array_diff_key($i, ['id' => 1]), $data['images']);
        $data['options'] = array_map(fn (array $g) => [
            'label' => $g['label'],
            'choices' => array_map(fn (array $c) => array_diff_key($c, ['id' => 1]), $g['choices']),
        ], $data['options']);

        return $data;
    }

    public function archive(Product $product, ?Admin $by = null): void
    {
        $this->setArchived($product, true, $by);
    }

    public function restore(Product $product, ?Admin $by = null): void
    {
        $this->setArchived($product, false, $by);
    }

    private function setArchived(Product $product, bool $archived, ?Admin $by): void
    {
        $changed = DB::transaction(function () use ($product, $archived) {
            $locked = Product::query()->whereKey($product->getKey())->lockForUpdate()->firstOrFail();

            if ($locked->is_archived === $archived) {
                return false;
            }

            $locked->update(['is_archived' => $archived]);
            $product->setRawAttributes($locked->getAttributes(), true);

            DB::afterCommit(fn () => $archived ? ProductArchived::dispatch($product) : ProductRestored::dispatch($product));

            return true;
        });

        if ($changed) {
            $this->audit->log(
                $archived ? 'archive' : 'restore',
                'product',
                (string) $product->getKey(),
                ($archived ? 'Архивиран продукт: ' : 'Възстановен продукт: ').$product->name,
                admin: $by,
            );
        }
    }

    /** @param  array<string, mixed>  $data */
    private function assertValid(array $data, ?Product $existing): void
    {
        $result = $this->validator->validate($data, $existing);

        if (! $result->ok) {
            throw new CatalogRuleException($result);
        }
    }

    /**
     * Trims text, drops blank spec lines, and clears the discount when it is switched off (kind and value go,
     * the label display stays: the demo keeps it).
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function normalize(array $data): array
    {
        $trim = fn (mixed $v) => is_string($v) ? trim($v) : $v;

        foreach (['name', 'brand', 'description', 'warranty'] as $key) {
            $data[$key] = $trim($data[$key] ?? null);
        }
        $data['sku'] = $this->skus->normalize((string) ($data['sku'] ?? ''));
        $data['in_stock'] = (bool) ($data['in_stock'] ?? true);

        $data['spec_lines'] = array_values(array_filter(
            array_map(fn ($line) => trim((string) $line), $data['spec_lines'] ?? []),
            fn (string $line) => $line !== '',
        ));

        $discount = $data['discount'] ?? [];
        $display = $discount['display'] ?? DiscountDisplay::Percent->value;
        $display = $display instanceof \BackedEnum ? $display->value : $display;
        $display = DiscountDisplay::tryFrom((string) $display)?->value ?? DiscountDisplay::Percent->value;

        if (empty($discount['on'])) {
            $discount = ['on' => false, 'kind' => null, 'value' => 0, 'display' => $display, 'starts_on' => null, 'ends_on' => null];
        } else {
            $kind = $discount['kind'] ?? null;
            $discount['kind'] = $kind instanceof \BackedEnum ? $kind->value : $kind;
            $discount['display'] = $display;
            $discount['starts_on'] = ($discount['starts_on'] ?? '') === '' ? null : $discount['starts_on'];
            $discount['ends_on'] = ($discount['ends_on'] ?? '') === '' ? null : $discount['ends_on'];
        }
        $data['discount'] = $discount;

        $data['images'] = array_map(function (array $image) {
            $image['alt'] = isset($image['alt']) ? trim((string) $image['alt']) : '';

            return $image;
        }, array_values($data['images'] ?? []));

        $data['options'] = array_map(function (array $group) {
            $group['label'] = trim((string) ($group['label'] ?? ''));
            $group['choices'] = array_map(function (array $choice) {
                $choice['label'] = trim((string) ($choice['label'] ?? ''));

                return $choice;
            }, array_values($group['choices'] ?? []));

            return $group;
        }, array_values($data['options'] ?? []));

        $data['attribute_values'] = $data['attribute_values'] ?? [];

        return $data;
    }

    /**
     * Column values of a validated form state. Attributes the new category does not define are dropped.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function columns(array $data, ?Product $existing): array
    {
        $category = Category::query()->with('attributeDefinitions')->findOrFail((int) $data['category_id']);
        $discount = $data['discount'];
        $on = ! empty($discount['on']);

        $columns = [
            'name' => $data['name'],
            'brand_id' => $this->brand($data['brand'])->getKey(),
            'category_id' => $category->getKey(),
            'description' => $data['description'],
            'warranty' => ($data['warranty'] ?? '') === '' ? null : $data['warranty'],
            'in_stock' => $data['in_stock'],
            'price_cents' => $data['price_cents'],
            'discount_kind' => $on ? DiscountKind::from($discount['kind']) : null,
            'discount_value' => $on ? $discount['value'] : 0,
            'discount_display' => DiscountDisplay::from($discount['display']),
            'discount_starts_on' => $on ? $discount['starts_on'] : null,
            'discount_ends_on' => $on ? $discount['ends_on'] : null,
            'spec_lines' => $data['spec_lines'],
            'attribute_values' => $this->attributeValues->normalize($category, $data['attribute_values']),
        ];

        if ($existing === null) {
            $columns['sku'] = $data['sku'];
            $columns['is_archived'] = false;
        }

        return $columns;
    }

    /** The brand with this name (case-insensitive), created when it is new. */
    private function brand(string $name): Brand
    {
        return Brand::query()->whereRaw('lower(name) = ?', [mb_strtolower($name)])->first()
            ?? Brand::create(['name' => $name, 'slug' => $this->slugger->uniqueSlug($this->slugger->slugify($name), Brand::class)]);
    }

    /** @param  list<array<string, mixed>>  $groups */
    private function syncOptions(Product $product, array $groups): void
    {
        $existing = $product->optionGroups()->with('choices')->get()->keyBy('id');
        $keptGroups = [];

        foreach ($groups as $gi => $groupData) {
            $group = $existing->get($groupData['id'] ?? null) ?? new ProductOptionGroup(['product_id' => $product->getKey()]);
            $group->fill(['label' => $groupData['label'], 'position' => $gi + 1])->save();
            $keptGroups[] = $group->getKey();

            $existingChoices = $group->choices->keyBy('id');
            $keptChoices = [];

            foreach ($groupData['choices'] as $ci => $choiceData) {
                $choice = $existingChoices->get($choiceData['id'] ?? null) ?? new ProductOptionChoice(['product_option_group_id' => $group->getKey()]);
                $choice->fill(['label' => $choiceData['label'], 'extra_cents' => $choiceData['extra_cents'], 'position' => $ci + 1])->save();
                $keptChoices[] = $choice->getKey();
            }

            $existingChoices->except($keptChoices)->each->delete();
        }

        $existing->except($keptGroups)->each->delete();
    }

    /** @param  list<array<string, mixed>>  $images */
    private function syncImages(Product $product, array $images): void
    {
        $existing = $product->images()->get()->keyBy('id');
        $kept = [];

        foreach ($images as $position => $data) {
            $image = $existing->get($data['id'] ?? null) ?? new ProductImage(['product_id' => $product->getKey()]);
            $pathChanged = ! $image->exists || $image->path !== $data['path'];

            $image->fill(['alt' => $data['alt'] === '' ? null : $data['alt'], 'position' => $position]);

            if ($pathChanged) {
                // A replaced file loses its variants (the model resets them), unless the caller carries them along.
                $image->path = $data['path'];
                $image->variants = $data['variants'] ?? null;
                [$width, $height] = isset($data['width'], $data['height'])
                    ? [$data['width'], $data['height']]
                    : $this->dimensions($data['path']);
                $image->width = $width;
                $image->height = $height;
            }

            $image->save();
            $kept[] = $image->getKey();

            if (blank($image->variants)) {
                DB::afterCommit(fn () => GenerateImageVariants::dispatch(ProductImage::class, $image->getKey()));
            }
        }

        $existing->except($kept)->each->delete();
    }

    /** @return array{0: ?int, 1: ?int} */
    private function dimensions(string $path): array
    {
        try {
            $image = $this->images->manager()->decodeBinary(Storage::disk(config('media.disk'))->get($path));

            return [$image->width(), $image->height()];
        } catch (Throwable) {
            return [null, null];
        }
    }

    /** @return list<array{string, list<array{string, int}>}> */
    private function optionsSnapshot(Product $product): array
    {
        return $product->optionGroups()->with('choices')->get()
            ->map(fn (ProductOptionGroup $g) => [$g->label, $g->choices->map(fn (ProductOptionChoice $c) => [$c->label, $c->extra_cents])->all()])
            ->all();
    }

    /** @return list<array{string, ?string}> */
    private function imagesSnapshot(Product $product): array
    {
        return $product->images()->get()->map(fn (ProductImage $i) => [$i->path, $i->alt])->all();
    }

    /**
     * Audit-friendly values: ids become names, dates and enums plain strings.
     *
     * @param  array<string, array{from: mixed, to: mixed}>  $changes
     * @return array<string, array{from: mixed, to: mixed}>
     */
    private function presentChanges(array $changes, mixed $brandBefore, mixed $categoryBefore, Product $product): array
    {
        $plain = fn (mixed $v) => match (true) {
            $v instanceof \BackedEnum => $v->value,
            $v instanceof \DateTimeInterface => $v->format('Y-m-d'),
            default => $v,
        };

        $out = [];
        foreach ($changes as $field => $change) {
            $out[$field] = ['from' => $plain($change['from']), 'to' => $plain($change['to'])];
        }

        if (isset($out['brand_id'])) {
            $out['brand'] = ['from' => Brand::query()->whereKey($brandBefore)->value('name'), 'to' => $product->brand()->value('name')];
            unset($out['brand_id']);
        }

        if (isset($out['category_id'])) {
            $out['category'] = ['from' => Category::query()->whereKey($categoryBefore)->value('name'), 'to' => $product->category()->value('name')];
            unset($out['category_id']);
        }

        return $out;
    }
}
