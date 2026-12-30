<?php

namespace App\Services\Content;

use App\Jobs\GenerateContentImageVariants;
use App\Models\Admin;
use App\Models\ContentEntry;
use App\Services\Audit\AuditLogger;
use App\Services\Media\ImageStorage;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/**
 * Site texts and images: registry defaults merged with the overrides in `content_entries`.
 * Writes validate (demo rules), store only values that differ from the default, audit and bump the content cache.
 */
class ContentRepository
{
    public function __construct(
        private readonly ContentRegistry $registry,
        private readonly ContentFieldValidator $validator,
        private readonly ContentCache $cache,
        private readonly AuditLogger $audit,
        private readonly ImageStorage $images,
    ) {}

    /**
     * Merged values of every group.
     *
     * @return array{texts: array<string, string>, images: array<string, array<string, string>>}
     */
    public function all(): array
    {
        return $this->merged($this->registry->groups());
    }

    /**
     * Merged values of the groups matching the prefixes (`shared`, `home`, `info.contact`, …).
     *
     * @param  list<string>|null  $prefixes
     * @return array{texts: array<string, string>, images: array<string, array<string, string>>}
     */
    public function forPrefixes(?array $prefixes): array
    {
        return $this->merged($this->registry->groupsMatching($prefixes));
    }

    /** @return array{texts: array<string, string>, images: array<string, array<string, string>>} */
    public function group(string $id): array
    {
        $group = $this->registry->group($id) ?? throw new \InvalidArgumentException("Unknown content group: $id");

        return $this->merged([$group]);
    }

    /** One merged text, for services that need a single value (placeholders in info pages). */
    public function text(string $key): string
    {
        return $this->all()['texts'][$key] ?? '';
    }

    /**
     * @param  array<string, string>  $texts  key => new value; only keys of the group
     * @param  array<string, array{path: string, alt?: string}>  $images  slot key => uploaded path and alt
     * @return bool whether anything changed
     *
     * @throws ValidationException errors keyed by field key
     */
    public function saveGroup(string $id, array $texts, array $images, Admin $by): bool
    {
        $group = $this->registry->group($id) ?? throw new \InvalidArgumentException("Unknown content group: $id");
        $fields = collect($this->registry->fields($id))->keyBy('key')->all();
        $slots = collect($this->registry->imageSlots($id))->keyBy('key')->all();

        $texts = array_map(fn ($v) => $this->validator->normalize((string) $v), $texts);
        $this->validator->validate($texts, $this->definitions($texts, $fields));
        $images = $this->validatedImages($images, $slots);

        $current = $this->merged([$group], withUrls: false);
        $defaults = $this->registry->defaults([$group]);
        $newPaths = [];
        $changed = false;

        DB::transaction(function () use ($id, $group, $texts, $images, $current, $defaults, $by, &$changed, &$newPaths) {
            foreach ($texts as $key => $value) {
                if ($value === $current['texts'][$key]) {
                    continue;
                }

                $changed = true;
                $this->store($key, $value, $defaults['texts'][$key], $by);
            }

            foreach ($images as $key => $image) {
                $now = ['path' => $current['images'][$key]['path'], 'alt' => $current['images'][$key]['alt']];

                if ($image === $now) {
                    continue;
                }

                $changed = true;
                if ($image['path'] !== $now['path']) {
                    $newPaths[] = $image['path'];
                }
                $this->store($key, $image, $defaults['images'][$key], $by);
            }

            if ($changed) {
                $this->audit->log('update', 'content', $id, "Редактирана част от сайта: {$group['title']}", admin: $by);
            }
        });

        if ($changed) {
            foreach ($newPaths as $path) {
                GenerateContentImageVariants::dispatch($path);
            }
            $this->cache->bump();
        }

        return $changed;
    }

    /**
     * Deletes the overrides of a group. Keys that also appear in another group (phone and email are in the top bar
     * and in the footer) belong to the first group that lists them, `shared.topbar`, and are reset only from there.
     *
     * @return bool whether anything was reset
     */
    public function resetGroup(string $id, Admin $by): bool
    {
        $group = $this->registry->group($id) ?? throw new \InvalidArgumentException("Unknown content group: $id");

        $keys = $this->ownedKeys($id);

        $deleted = ContentEntry::query()->whereIn('key', $keys)->delete();

        if ($deleted > 0) {
            $this->audit->log('update', 'content', $id, "Върната по подразбиране част от сайта: {$group['title']}", admin: $by);
            $this->cache->bump();
        }

        return $deleted > 0;
    }

    /**
     * Ids of the groups that have a stored override among the keys a reset would delete.
     *
     * @return list<string>
     */
    public function overriddenGroupIds(): array
    {
        $stored = ContentEntry::query()->pluck('key')->flip();

        return array_values(array_filter(
            array_map(fn (array $g) => $g['id'], $this->registry->groups()),
            fn (string $id) => count(array_filter($this->ownedKeys($id), fn (string $k) => $stored->has($k))) > 0,
        ));
    }

    /**
     * Keys a group owns: its images and the texts no earlier group lists (phone and email belong to `shared.topbar`).
     *
     * @return list<string>
     */
    private function ownedKeys(string $id): array
    {
        $keys = [];
        foreach ($this->registry->fields($id) as $f) {
            if ($this->registry->groupsOfKey($f['key'])[0] === $id) {
                $keys[] = $f['key'];
            }
        }
        foreach ($this->registry->imageSlots($id) as $slot) {
            $keys[] = $slot['key'];
        }

        return $keys;
    }

    /**
     * @param  list<array<string, mixed>>  $groups
     * @return array{texts: array<string, string>, images: array<string, array<string, string>>}
     */
    private function merged(array $groups, bool $withUrls = true): array
    {
        $defaults = $this->registry->defaults($groups);
        $entries = ContentEntry::query()
            ->whereIn('key', [...array_keys($defaults['texts']), ...array_keys($defaults['images'])])
            ->pluck('value', 'key');

        $texts = $defaults['texts'];
        foreach ($texts as $key => $default) {
            if ($entries->has($key) && is_string($entries[$key])) {
                $texts[$key] = $entries[$key];
            }
        }

        $images = [];
        foreach ($defaults['images'] as $key => $default) {
            $value = $entries->has($key) && is_array($entries[$key]) ? $entries[$key] : $default;
            $image = ['path' => $value['path'], 'alt' => (string) ($value['alt'] ?? '')];

            $images[$key] = $withUrls ? $this->present($image) : $image;
        }

        return ['texts' => $texts, 'images' => $images];
    }

    /**
     * @param  array{path: string, alt: string}  $image
     * @return array<string, string>
     */
    private function present(array $image): array
    {
        $out = ['url' => $this->images->url($image['path']), 'alt' => $image['alt'], 'path' => $image['path']];
        $disk = Storage::disk(config('media.disk'));

        // Variants exist only for uploaded images, once their job has run; default assets are served as they are.
        foreach ($this->images->variantsFor($image['path']) as $name => $variant) {
            if ($disk->exists($variant)) {
                $out[$name] = $this->images->url($variant);
            }
        }

        return $out;
    }

    /**
     * @param  array<string, string>  $texts
     * @param  array<string, array<string, mixed>>  $fields
     * @return array<string, array<string, mixed>>
     */
    private function definitions(array $texts, array $fields): array
    {
        $unknown = array_diff_key($texts, $fields);
        if ($unknown !== []) {
            throw new \InvalidArgumentException('Keys outside the group: '.implode(', ', array_keys($unknown)));
        }

        return $fields;
    }

    /**
     * @param  array<string, array<string, mixed>>  $images
     * @param  array<string, array<string, mixed>>  $slots
     * @return array<string, array{path: string, alt: string}>
     */
    private function validatedImages(array $images, array $slots): array
    {
        $out = [];
        $errors = [];
        $disk = Storage::disk(config('media.disk'));

        foreach ($images as $key => $image) {
            if (! isset($slots[$key])) {
                throw new \InvalidArgumentException("Image slot outside the group: $key");
            }

            $path = trim((string) ($image['path'] ?? ''));
            $alt = $this->validator->normalize((string) ($image['alt'] ?? ''));
            $label = $slots[$key]['label'];

            if ($path === '' || str_contains($path, '..') || ! $disk->exists($path)) {
                $errors[$key] = ["Качете изображение за „{$label}“."];
            } elseif (mb_strlen($alt) > 250) {
                $errors[$key] = ['„Алтернативен текст“ е твърде дълго.'];
            } else {
                $out[$key] = ['path' => $path, 'alt' => $alt];
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        return $out;
    }

    /**
     * Writes an override, or deletes the row when the value equals the default.
     *
     * @param  string|array<string, string>  $value
     * @param  string|array<string, string>  $default
     */
    private function store(string $key, string|array $value, string|array $default, Admin $by): void
    {
        if ($value === $default) {
            ContentEntry::query()->whereKey($key)->delete();

            return;
        }

        ContentEntry::query()->updateOrCreate(['key' => $key], [
            'value' => $value,
            'updated_by_admin_id' => $by->getKey(),
            'updated_at' => now(),
        ]);
    }
}
