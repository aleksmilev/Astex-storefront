<?php

namespace App\Services\Catalog;

use App\Filament\Support\AuditsChanges;
use App\Jobs\GenerateImageVariants;
use App\Models\Admin;
use App\Models\Pack;
use App\Services\Audit\AuditLogger;
use App\Services\Media\ImageStorage;
use Illuminate\Support\Facades\DB;

/** Pack writes (segment 04, rules 33–37). Packs use last-write-wins. Audit is written after commit, only on change. */
class PackWriter
{
    public const DEFAULT_NOTE = 'Цена според избраната конфигурация';

    public const DEFAULT_CTA = 'Поискай оферта за пакета';

    public const DEFAULT_IMAGE = 'office.png';

    public const DEFAULT_IMAGE_ALT = 'Офис оборудване';

    public function __construct(
        private readonly PackValidator $validator,
        private readonly AuditLogger $audit,
        private readonly ImageStorage $images,
    ) {}

    /**
     * Creates or updates a pack. A new pack without an image gets the seed asset `office.png`.
     * `$duplicated` only changes the audit wording ("Дублиран пакет").
     *
     * @param  array<string, mixed>  $data  name, title, seats, items, note, cta_label, image_path, image_alt
     *
     * @throws CatalogRuleException
     */
    public function save(array $data, ?Pack $existing = null, ?Admin $by = null, bool $duplicated = false): Pack
    {
        $data = $this->normalize($data);
        $result = $this->validator->validate($data);

        if (! $result->ok) {
            throw new CatalogRuleException($result);
        }

        [$pack, $changes] = DB::transaction(function () use ($data, $existing) {
            $pack = $existing ? Pack::query()->whereKey($existing->getKey())->lockForUpdate()->firstOrFail() : new Pack;
            $pack->fill([
                'name' => $data['name'],
                'title' => $data['title'],
                'seats' => $data['seats'],
                'items' => $data['items'],
                'note' => $data['note'] === '' ? self::DEFAULT_NOTE : $data['note'],
                'cta_label' => $data['cta_label'] === '' ? self::DEFAULT_CTA : $data['cta_label'],
            ]);

            if (($data['image_path'] ?? '') !== '') {
                $pack->image_path = $data['image_path'];
                $pack->image_alt = $data['image_alt'] === '' ? null : $data['image_alt'];
            } elseif (! $pack->image_path) {
                $stored = $this->images->store(database_path('seeders/assets/'.self::DEFAULT_IMAGE), 'packs/new');
                $pack->image_path = $stored->path;
                $pack->image_alt = $data['image_alt'] !== '' ? $data['image_alt'] : self::DEFAULT_IMAGE_ALT;
            }

            if (! $pack->exists) {
                $pack->position = (int) Pack::query()->max('position') + 1;
            }

            $changes = AuditsChanges::diff($pack, ['name', 'title', 'seats', 'items', 'note', 'cta_label', 'image_path', 'image_alt']);
            $pack->save();

            if (blank($pack->image_variants)) {
                DB::afterCommit(fn () => GenerateImageVariants::dispatch(Pack::class, $pack->getKey(), 'image_path', 'image_variants'));
            }

            return [$pack, $changes];
        });

        if ($existing === null) {
            $this->audit->log($duplicated ? 'duplicate' : 'create', 'pack', (string) $pack->getKey(), ($duplicated ? 'Дублиран пакет: ' : 'Нов пакет: ').$pack->name, admin: $by);
        } elseif ($changes !== []) {
            $this->audit->log('update', 'pack', (string) $pack->getKey(), "Редактиран пакет: {$pack->name}", $changes, $by);
        }

        return $pack->refresh();
    }

    /**
     * Prefill for "Дублирай": nothing is saved. The image file is shared with the original (dedupe is safe).
     *
     * @return array<string, mixed>
     */
    public function duplicateData(Pack $pack): array
    {
        return [
            'name' => $pack->name.' (копие)',
            'title' => $pack->title,
            'seats' => $pack->seats,
            'items' => $pack->items,
            'note' => $pack->note,
            'cta_label' => $pack->cta_label,
            'image_path' => $pack->image_path,
            'image_alt' => $pack->image_alt,
        ];
    }

    public function setHidden(Pack $pack, bool $hidden, ?Admin $by = null): void
    {
        if ($pack->is_hidden === $hidden) {
            return;
        }

        $pack->update(['is_hidden' => $hidden]);
        $this->audit->log('update', 'pack', (string) $pack->getKey(), ($hidden ? 'Скрит пакет: ' : 'Показан пакет: ').$pack->name, admin: $by);
    }

    /** @param  list<int|string>  $ids */
    public function reorder(array $ids, ?Admin $by = null): void
    {
        $changed = DB::transaction(function () use ($ids) {
            $all = Pack::query()->ordered()->get()->keyBy('id');
            $ordered = collect($ids)->map(fn ($id) => (int) $id)->unique()->filter(fn (int $id) => $all->has($id))
                ->merge($all->keys()->diff($ids))->values();

            $changed = false;
            foreach ($ordered as $i => $id) {
                if ($all[$id]->position !== $i + 1) {
                    $all[$id]->update(['position' => $i + 1]);
                    $changed = true;
                }
            }

            return $changed;
        });

        if ($changed) {
            $this->audit->log('reorder', 'pack', null, 'Подредба на пакетите', admin: $by);
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function normalize(array $data): array
    {
        foreach (['name', 'title', 'seats', 'note', 'cta_label', 'image_alt', 'image_path'] as $key) {
            $data[$key] = trim((string) ($data[$key] ?? ''));
        }

        $data['items'] = array_map(fn ($item) => trim((string) $item), array_values($data['items'] ?? []));

        return $data;
    }
}
