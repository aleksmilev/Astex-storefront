<?php

namespace App\Http\Controllers\Api;

use App\Filament\Pages\MyAccount;
use App\Filament\Resources\CategoryResource;
use App\Filament\Resources\ProductResource;
use App\Http\Controllers\Controller;
use App\Http\Requests\EditorImageRequest;
use App\Models\Admin;
use App\Services\Content\ContentRegistry;
use App\Services\Content\ContentRepository;
use App\Services\Content\InfoPageService;
use App\Services\Media\ImageStorage;
use Filament\Facades\Filament;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

/**
 * Admin-only endpoints of the storefront visual editor (segment 15). They only translate HTTP to the 06 services,
 * which validate, sanitize, audit and bump the content cache.
 */
class EditorController extends Controller
{
    private const ID = 987654321;

    public function session(): JsonResponse
    {
        $admin = Auth::guard('admin')->user();

        if (! $admin instanceof Admin) {
            return response()->json(['admin' => null]);
        }

        return response()->json([
            'admin' => ['id' => $admin->getKey(), 'name' => $admin->name],
            'urls' => [
                'panel' => $this->adminUrl(Filament::getPanel('admin')->getUrl()),
                'account' => $this->adminUrl(MyAccount::getUrl(panel: 'admin')),
                'logout' => route('api.editor.logout', absolute: false),
                'product_edit' => $this->adminUrl(str_replace((string) self::ID, '{id}', ProductResource::getUrl('edit', ['record' => self::ID], panel: 'admin'))),
                'category_edit' => $this->adminUrl(str_replace((string) self::ID, '{id}', CategoryResource::getUrl('edit', ['record' => self::ID], panel: 'admin'))),
            ],
        ]);
    }

    /** Ends only the admin login: a customer signed in in the same browser stays signed in. */
    public function logout(Request $request): Response
    {
        Auth::guard('admin')->logout();
        $request->session()->forget(['admin_login_at', 'admin_last_seen_at', 'admin_pwd_at']);
        $request->session()->regenerateToken();

        return response()->noContent();
    }

    public function registry(ContentRegistry $registry, ContentRepository $content): JsonResponse
    {
        $overridden = array_flip($content->overriddenGroupIds());
        $defaults = $registry->defaults();
        $merged = $content->all();

        $groups = [];
        foreach ($registry->groups() as $group) {
            $fields = [];
            foreach ($group['fields'] as $f) {
                $fields[] = isset($f['key'])
                    ? [
                        'key' => $f['key'], 'label' => $f['label'], 'type' => $f['type'], 'max' => $f['max'],
                        'value' => $merged['texts'][$f['key']], 'default' => $f['default'],
                    ]
                    : ['heading' => $f['heading']];
            }

            $images = [];
            foreach ($group['images'] ?? [] as $slot) {
                $default = $defaults['images'][$slot['key']];
                $images[] = [
                    'key' => $slot['key'],
                    'label' => $slot['label'],
                    'value' => $merged['images'][$slot['key']],
                    'default' => ['url' => $registry->imageUrl($default['path']), 'path' => $default['path'], 'alt' => $default['alt']],
                ];
            }

            $groups[] = [
                'id' => $group['id'], 'title' => $group['title'], 'page' => $group['page'],
                'fields' => $fields, 'images' => $images, 'overridden' => isset($overridden[$group['id']]),
            ];
        }

        return response()->json(['data' => $groups]);
    }

    public function saveGroup(Request $request, string $group, ContentRegistry $registry, ContentRepository $content): JsonResponse
    {
        abort_if($registry->group($group) === null, 404);

        $data = $request->validate([
            'values' => ['sometimes', 'array'],
            'values.*' => ['nullable', 'string'],
            'images' => ['sometimes', 'array'],
            'images.*' => ['array'],
            'images.*.path' => ['nullable', 'string'],
            'images.*.alt' => ['nullable', 'string'],
        ]);
        $values = $data['values'] ?? [];
        $images = $data['images'] ?? [];

        $unknown = array_merge(
            array_diff_key($values, array_flip(array_column($registry->fields($group), 'key'))),
            array_diff_key($images, array_flip(array_column($registry->imageSlots($group), 'key'))),
        );
        if ($unknown !== []) {
            throw ValidationException::withMessages(array_map(fn () => ['Непознато поле.'], $unknown));
        }

        $content->saveGroup($group, array_map(fn ($v) => (string) $v, $values), $images, $request->user('admin'));

        return $this->group($group, $registry, $content);
    }

    public function resetGroup(Request $request, string $group, ContentRegistry $registry, ContentRepository $content): JsonResponse
    {
        abort_if($registry->group($group) === null, 404);

        $content->resetGroup($group, $request->user('admin'));

        return $this->group($group, $registry, $content);
    }

    public function uploadImage(EditorImageRequest $request, ImageStorage $images): JsonResponse
    {
        $stored = $images->store($request->file('image'), 'content');

        return response()->json([
            'path' => $stored->path,
            'url' => $images->url($stored->path),
            'width' => $stored->width,
            'height' => $stored->height,
        ], 201);
    }

    public function infoPage(string $slug, InfoPageService $pages): JsonResponse
    {
        return response()->json(['data' => $pages->raw($slug) ?? abort(404)]);
    }

    public function saveInfoPage(Request $request, string $slug, InfoPageService $pages): JsonResponse
    {
        abort_if($pages->raw($slug) === null, 404);

        $data = $request->validate([
            'title' => ['present', 'nullable', 'string'],
            'lead' => ['present', 'nullable', 'string'],
            'sections' => ['present', 'array'],
            'sections.*' => ['array'],
            'sections.*.heading' => ['nullable', 'string'],
            'sections.*.html' => ['nullable', 'string'],
        ]);

        $pages->save($slug, [
            'title' => (string) $data['title'],
            'lead' => (string) $data['lead'],
            'sections' => array_map(fn (array $s) => [
                'heading' => (string) ($s['heading'] ?? ''),
                'html' => (string) ($s['html'] ?? ''),
            ], $data['sections']),
        ], $request->user('admin'));

        return response()->json(['data' => $pages->raw($slug)]);
    }

    /**
     * With an admin domain (production) Filament's URLs already point at it. Without one (dev) they carry the
     * host the editor request came through, the storefront's dev server, which does not serve the panel.
     */
    private function adminUrl(string $url): string
    {
        if (config('admin.domain')) {
            return $url;
        }

        $app = parse_url((string) config('app.url'));
        $target = parse_url($url);

        return $app['scheme'].'://'.$app['host'].(isset($app['port']) ? ':'.$app['port'] : '')
            .($target['path'] ?? '/').(isset($target['query']) ? '?'.$target['query'] : '');
    }

    /** The registry entry of one group, as GET /registry lists it. */
    private function group(string $id, ContentRegistry $registry, ContentRepository $content): JsonResponse
    {
        $all = json_decode($this->registry($registry, $content)->getContent(), true)['data'];

        return response()->json(['data' => collect($all)->firstWhere('id', $id)]);
    }
}
