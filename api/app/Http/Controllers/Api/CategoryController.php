<?php

namespace App\Http\Controllers\Api;

use App\Enums\CategoryKind;
use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Product;
use App\Models\SlugRedirect;
use Illuminate\Http\JsonResponse;

class CategoryController extends Controller
{
    public const NOT_FOUND = 'Категорията не е намерена.';

    public function show(string $slug): JsonResponse
    {
        $category = Category::query()->active()->where('slug', $slug)->first();

        if ($category === null) {
            return $this->notFound($slug);
        }

        if ($category->kind === CategoryKind::Page) {
            return response()->json(['kind' => 'page', 'path' => $category->link()]);
        }

        $category->loadMissing('group');
        $filterable = $category->attributeDefinitions()->where('is_filterable', true)->get(['key', 'label']);

        return response()->json([
            'id' => $category->id,
            'kind' => 'listing',
            'name' => $category->name,
            'slug' => $category->slug,
            'description' => $category->description,
            'meta_title' => $category->meta_title,
            'meta_description' => $category->meta_description,
            'group' => ['id' => $category->group->id, 'name' => $category->group->name],
            'image' => $category->imageUrl() ? ['url' => $category->imageUrl('card'), 'alt' => (string) $category->image_alt] : null,
            // Filterable attributes in position order: the storefront needs the keys to read `?ram_gb=16` from the URL.
            'attributes' => $filterable->map(fn ($a) => ['key' => $a->key, 'label' => $a->label])->all(),
            'product_count' => Product::query()->visible()->where('products.category_id', $category->id)->count(),
        ]);
    }

    /** An old slug of a live category answers 404 with a redirect hint; anything else is a plain 404. */
    private function notFound(string $slug): JsonResponse
    {
        $body = ['message' => self::NOT_FOUND];

        $redirect = SlugRedirect::query()->where('entity_type', 'category')->where('old_slug', $slug)->first();
        $target = $redirect ? Category::query()->active()->find($redirect->entity_id) : null;

        if ($target !== null) {
            $body['redirect'] = ['slug' => $target->slug];
        }

        return response()->json($body, 404);
    }
}
