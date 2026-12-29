<?php

namespace App\Services\Content;

use App\Services\Media\ImageStorage;

/**
 * Reads `config/content.php`: which editable texts and image slots exist, and their defaults.
 *
 * @phpstan-type Field array{key: string, label: string, type: string, max: int, default: string}
 * @phpstan-type ImageSlot array{key: string, label: string, default: array{asset: string, alt: string}}
 * @phpstan-type Group array{id: string, title: string, page: ?string, fields: list<array<string, mixed>>, images?: list<array<string, mixed>>}
 */
class ContentRegistry
{
    public function __construct(private readonly ImageStorage $images) {}

    /** @return list<Group> */
    public function groups(): array
    {
        return config('content.groups');
    }

    /** @return Group|null */
    public function group(string $id): ?array
    {
        foreach ($this->groups() as $group) {
            if ($group['id'] === $id) {
                return $group;
            }
        }

        return null;
    }

    /**
     * Groups whose id equals a prefix or starts with "prefix." (`shared` matches `shared.topbar`).
     *
     * @param  list<string>|null  $prefixes  null = all groups
     * @return list<Group>
     */
    public function groupsMatching(?array $prefixes): array
    {
        if ($prefixes === null) {
            return $this->groups();
        }

        return array_values(array_filter($this->groups(), function (array $g) use ($prefixes) {
            foreach ($prefixes as $p) {
                if ($g['id'] === $p || str_starts_with($g['id'], $p.'.')) {
                    return true;
                }
            }

            return false;
        }));
    }

    /**
     * The editable fields of a group, headings left out.
     *
     * @return list<Field>
     */
    public function fields(string $groupId): array
    {
        $group = $this->group($groupId);

        return $group ? array_values(array_filter($group['fields'], fn (array $f) => isset($f['key']))) : [];
    }

    /** @return list<ImageSlot> */
    public function imageSlots(string $groupId): array
    {
        return $this->group($groupId)['images'] ?? [];
    }

    /** First definition of a key; shared keys appear in several groups with the same definition. */
    public function field(string $key): ?array
    {
        foreach ($this->groups() as $group) {
            foreach ($group['fields'] as $f) {
                if (($f['key'] ?? null) === $key) {
                    return $f;
                }
            }
        }

        return null;
    }

    public function imageSlot(string $key): ?array
    {
        foreach ($this->groups() as $group) {
            foreach ($group['images'] ?? [] as $slot) {
                if ($slot['key'] === $key) {
                    return $slot;
                }
            }
        }

        return null;
    }

    /** Group ids a text key belongs to. */
    public function groupsOfKey(string $key): array
    {
        $ids = [];
        foreach ($this->groups() as $group) {
            foreach ($group['fields'] as $f) {
                if (($f['key'] ?? null) === $key) {
                    $ids[] = $group['id'];
                }
            }
        }

        return $ids;
    }

    /**
     * Defaults of every text key, and of every image slot as `{url, alt, path}`.
     *
     * @param  list<Group>|null  $groups
     * @return array{texts: array<string, string>, images: array<string, array{path: string, alt: string}>}
     */
    public function defaults(?array $groups = null): array
    {
        $texts = [];
        $images = [];

        foreach ($groups ?? $this->groups() as $group) {
            foreach ($group['fields'] as $f) {
                if (isset($f['key'])) {
                    $texts[$f['key']] = $f['default'];
                }
            }
            foreach ($group['images'] ?? [] as $slot) {
                $images[$slot['key']] = [
                    'path' => trim(config('content.default_images_dir'), '/').'/'.$slot['default']['asset'],
                    'alt' => $slot['default']['alt'],
                ];
            }
        }

        return ['texts' => $texts, 'images' => $images];
    }

    public function imageUrl(string $path): ?string
    {
        return $this->images->url($path);
    }
}
