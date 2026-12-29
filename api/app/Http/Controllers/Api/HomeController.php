<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PackResource;
use App\Http\Resources\ProductCardResource;
use App\Models\Pack;
use App\Models\Product;
use App\Services\Catalog\CardLoader;
use App\Services\Catalog\CatalogCache;
use App\Services\Content\ContentCache;
use App\Services\Content\HomeLayoutService;
use App\Support\SofiaDate;
use Illuminate\Http\JsonResponse;

/**
 * Everything the home page needs apart from the texts (`/api/content`) and the menu (`/api/menu`).
 * It embeds priced cards, so the cached response depends on the content version, the catalog version
 * and the Sofia date.
 */
class HomeController extends Controller
{
    public function __construct(
        private readonly HomeLayoutService $layout,
        private readonly CardLoader $cards,
        private readonly ContentCache $content,
        private readonly CatalogCache $catalog,
    ) {}

    public function show(): JsonResponse
    {
        $data = $this->content->remember('home', ['catalog' => $this->catalog->version(), 'date' => SofiaDate::today()], fn () => $this->build());

        return response()->json($data)->header('Cache-Control', 'public, max-age=60');
    }

    /** @return array<string, mixed> */
    private function build(): array
    {
        $layout = $this->layout->layout();
        $visible = collect($layout['sections'])->pluck('visible', 'key');

        return [
            'sections' => array_map(fn (array $s) => ['key' => $s['key'], 'visible' => $s['visible']], $layout['sections']),
            // Data of hidden sections is left out to keep the payload small.
            'featured' => $visible['top'] ? $this->cardsFor($layout['featured']) : [],
            'popular' => $visible['promo'] ? $this->cardsFor($layout['popular']) : [],
            'packs' => $visible['packs']
                ? Pack::query()->visible()->ordered()->get()->map(fn (Pack $p) => (new PackResource($p))->resolve())->all()
                : [],
        ];
    }

    /**
     * Cards of the visible products among the ids, in list order.
     *
     * @param  list<int>  $ids
     * @return list<array<string, mixed>>
     */
    private function cardsFor(array $ids): array
    {
        $visibleIds = Product::query()->visible()->whereIn('products.id', $ids)->pluck('products.id')->all();

        return $this->cards->load(array_values(array_intersect($ids, $visibleIds)))
            ->map(fn (Product $p) => (new ProductCardResource($p))->resolve())
            ->all();
    }
}
