<?php

namespace App\Services\Seo;

use App\Models\Category;
use App\Models\InfoPage;
use App\Models\Product;
use App\Services\Catalog\CatalogCache;
use App\Services\Content\ContentCache;
use App\Support\SofiaDate;
use Illuminate\Support\Facades\Cache;
use XMLWriter;

/**
 * `sitemap.xml` of the storefront (segment 16 rule 7): the static pages, every listing category, every visible
 * product and every info page, with absolute URLs on `FRONTEND_URL`. The XML is cached for an hour under the catalog
 * and content versions, so an admin save retires it at once. One file is enough up to 10,000 URLs (the sitemap
 * limit is 50,000); beyond that, switch to a sitemap index.
 */
class SitemapBuilder
{
    public const TTL_SECONDS = 3600;

    private const STATIC_PATHS = ['/', '/katalog', '/promotsii', '/paketi', '/izrabotka-na-saitove'];

    public function __construct(
        private readonly CatalogCache $catalog,
        private readonly ContentCache $content,
    ) {}

    public function xml(): string
    {
        $key = sprintf(
            'sitemap:%d:%d:%s:%s',
            $this->catalog->version(),
            $this->content->version(),
            SofiaDate::today(),
            md5((string) config('app.frontend_url')),
        );

        return Cache::remember($key, self::TTL_SECONDS, fn () => $this->build());
    }

    public function build(): string
    {
        $base = rtrim((string) config('app.frontend_url'), '/');
        $xml = new XMLWriter;
        $xml->openMemory();
        $xml->setIndent(true);
        $xml->startDocument('1.0', 'UTF-8');
        $xml->startElement('urlset');
        $xml->writeAttribute('xmlns', 'http://www.sitemaps.org/schemas/sitemap/0.9');

        $url = function (string $path, ?string $lastmod = null) use ($xml, $base): void {
            $xml->startElement('url');
            $xml->writeElement('loc', $base.$path);
            if ($lastmod !== null) {
                $xml->writeElement('lastmod', $lastmod);
            }
            $xml->endElement();
        };

        foreach (self::STATIC_PATHS as $path) {
            $url($path);
        }

        Category::query()->active()->listing()->ordered()->get(['categories.slug'])
            ->each(fn (Category $c) => $url('/katalog/'.$c->slug));

        Product::query()->visible()->orderBy('products.id')
            ->get(['products.slug', 'products.updated_at'])
            ->each(fn (Product $p) => $url('/produkt/'.$p->slug, $p->updated_at?->toAtomString()));

        InfoPage::query()->orderBy('position')->get(['slug', 'updated_at'])
            ->each(fn (InfoPage $i) => $url('/info/'.$i->slug, $i->updated_at?->toAtomString()));

        $xml->endElement();

        return $xml->outputMemory();
    }
}
