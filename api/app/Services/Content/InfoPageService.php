<?php

namespace App\Services\Content;

use App\Models\Admin;
use App\Models\InfoPage;
use App\Services\Audit\AuditLogger;
use App\Services\Media\ImageStorage;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/**
 * Info pages: public read model (with `{{phone}}`-style placeholders resolved) and the validated, sanitized,
 * audited write used by Filament and the visual editor. Last write wins (no optimistic lock).
 */
class InfoPageService
{
    public const MAX_SECTIONS = 20;

    public const NAV_GROUPS = ['За Astex', 'Поръчки и обслужване', 'Решения за фирми', 'Условия и данни'];

    /** Placeholder => content key. */
    public const PLACEHOLDERS = [
        'phone' => 'shared.phone',
        'email' => 'shared.email',
        'address' => 'shared.address',
        'company' => 'shared.company',
        'eik' => 'shared.eik',
    ];

    public function __construct(
        private readonly ContentRepository $content,
        private readonly ContentFieldValidator $validator,
        private readonly HtmlSanitizer $sanitizer,
        private readonly ContentCache $cache,
        private readonly AuditLogger $audit,
        private readonly ImageStorage $images,
    ) {}

    /**
     * The nav: pages grouped in the demo order.
     *
     * @return list<array{name: string, pages: list<array{key: string, slug: string, title: string}>}>
     */
    public function list(): array
    {
        $groups = [];

        foreach (InfoPage::query()->orderBy('position')->get(['key', 'slug', 'title', 'nav_group']) as $page) {
            $groups[$page->nav_group] ??= ['name' => $page->nav_group, 'pages' => []];
            $groups[$page->nav_group]['pages'][] = ['key' => $page->key, 'slug' => $page->slug, 'title' => $page->title];
        }

        return array_values($groups);
    }

    /**
     * A page for the storefront, placeholders replaced by the current HTML-escaped values.
     *
     * @return array{key: string, slug: string, title: string, lead: string, photo: ?array{url: string, alt: string}, sections: list<array{heading: string, html: string}>}|null
     */
    public function get(string $slug): ?array
    {
        $page = InfoPage::query()->where('slug', $slug)->first();

        if (! $page) {
            return null;
        }

        $texts = $this->content->all()['texts'];
        $replace = [];
        foreach (self::PLACEHOLDERS as $name => $key) {
            $replace['{{'.$name.'}}'] = e($texts[$key] ?? '');
        }

        return [
            'key' => $page->key,
            'slug' => $page->slug,
            'title' => $page->title,
            'lead' => $page->lead,
            'needs_legal_review' => $page->needs_legal_review,
            'photo' => $page->photo_path ? ['url' => $this->images->url($page->photo_path), 'alt' => $page->title] : null,
            'sections' => array_map(fn (array $s) => [
                'heading' => $s['heading'],
                'html' => strtr($s['html'], $replace),
            ], $page->sections),
        ];
    }

    /**
     * The page as stored, placeholders (`{{phone}}`) untouched: what an editor must show and send back.
     *
     * @return array{key: string, slug: string, title: string, lead: string, sections: list<array{heading: string, html: string}>}|null
     */
    public function raw(string $slug): ?array
    {
        $page = InfoPage::query()->where('slug', $slug)->first();

        return $page ? [
            'key' => $page->key,
            'slug' => $page->slug,
            'title' => $page->title,
            'lead' => $page->lead,
            'sections' => array_map(fn (array $s) => ['heading' => $s['heading'], 'html' => $s['html']], $page->sections),
        ] : null;
    }

    /**
     * @param  array{title?: string, lead?: string, sections?: list<array{heading: string, html: string}>, photo_path?: ?string, needs_legal_review?: bool}  $data
     * @return bool whether anything changed
     *
     * @throws ValidationException errors keyed `title`, `lead`, `sections.N.heading`, `sections.N.html`, `photo_path`
     */
    public function save(string $slug, array $data, Admin $by): bool
    {
        $page = InfoPage::query()->where('slug', $slug)->firstOrFail();

        $title = $this->validator->normalize((string) ($data['title'] ?? $page->title));
        $lead = $this->validator->normalize((string) ($data['lead'] ?? $page->lead));
        $sections = $data['sections'] ?? $page->sections;

        $this->validate($title, $lead, $sections, $data);

        // Content that did not change is stored as it was; only new or edited HTML is sanitized.
        $known = array_column($page->sections, 'html');
        $clean = [];
        foreach ($sections as $s) {
            $html = (string) $s['html'];
            $clean[] = [
                'heading' => $this->validator->normalize((string) $s['heading']),
                'html' => in_array($html, $known, true) ? $html : $this->sanitizer->clean($html),
            ];
        }

        $page->fill(['title' => $title, 'lead' => $lead]);

        // Loose comparison: jsonb does not keep key order, so the stored sections come back reordered.
        if ($clean != $page->sections) {
            $page->sections = $clean;
        }

        if (array_key_exists('photo_path', $data)) {
            $page->photo_path = $data['photo_path'] ?: null;
        }

        if (array_key_exists('needs_legal_review', $data)) {
            $page->needs_legal_review = (bool) $data['needs_legal_review'];
        }

        if (! $page->isDirty()) {
            return false;
        }

        DB::transaction(function () use ($page, $by) {
            $page->save();
            $this->audit->log('update', 'info', $page->key, "Редактирана страница: {$page->title}", admin: $by);
        });

        $this->cache->bump();

        return true;
    }

    /** @param  list<array<string, mixed>>  $sections */
    private function validate(string $title, string $lead, array $sections, array $data): void
    {
        $errors = [];
        $record = function (string $key, ?string $message) use (&$errors) {
            if ($message !== null) {
                $errors[$key] = [$message];
            }
        };

        $record('title', $this->validator->check(['label' => 'Заглавие', 'max' => 120], $title));
        $record('lead', $this->validator->check(['label' => 'Въведение', 'max' => 600], $lead));

        if ($sections === []) {
            $errors['sections'] = ['Добавете поне един раздел.'];
        } elseif (count($sections) > self::MAX_SECTIONS) {
            $errors['sections'] = ['Най-много 20 раздела.'];
        }

        foreach (array_values($sections) as $i => $s) {
            $record("sections.$i.heading", $this->validator->check(['label' => 'Заглавие на раздела', 'max' => 160], (string) ($s['heading'] ?? '')));
            $record("sections.$i.html", $this->validator->check(['label' => 'Съдържание', 'max' => HtmlSanitizer::MAX_LENGTH], (string) ($s['html'] ?? '')));
        }

        $photo = $data['photo_path'] ?? null;
        if ($photo && (str_contains($photo, '..') || ! Storage::disk(config('media.disk'))->exists($photo))) {
            $errors['photo_path'] = ['Качете изображение за „Снимка“.'];
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }
}
