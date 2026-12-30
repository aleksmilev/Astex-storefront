<?php

namespace Tests\Feature\Seo;

use App\Models\Category;
use App\Models\InfoPage;
use App\Models\Product;
use Illuminate\Support\Facades\Cache;
use Tests\Support\SeedsDemoCatalog;
use Tests\TestCase;

class SitemapAndRobotsTest extends TestCase
{
    use SeedsDemoCatalog;

    protected function setUp(): void
    {
        parent::setUp();
        config(['app.frontend_url' => 'https://shop.test', 'admin.domain' => 'admin.shop.test']);
        Cache::flush();
    }

    private function urls(string $xml): array
    {
        $doc = simplexml_load_string($xml);
        $this->assertNotFalse($doc, 'sitemap is not well-formed XML');

        return array_map(fn ($u) => (string) $u->loc, iterator_to_array($doc->url, false));
    }

    public function test_sitemap_is_valid_xml_with_the_static_pages_categories_products_and_info_pages(): void
    {
        InfoPage::create(['key' => 'about', 'slug' => 'za-nas', 'title' => 'За нас', 'lead' => 'x', 'sections' => [], 'nav_group' => 'Компания', 'position' => 1]);
        $product = Product::visible()->firstOrFail();

        $response = $this->get('/sitemap.xml')->assertOk();
        $this->assertStringStartsWith('application/xml', $response->headers->get('Content-Type'));
        $this->assertStringContainsString('max-age=3600', $response->headers->get('Cache-Control'));

        $urls = $this->urls($response->getContent());
        foreach (['/', '/katalog', '/promotsii', '/paketi', '/izrabotka-na-saitove', '/katalog/laptopi', '/info/za-nas', '/produkt/'.$product->slug] as $path) {
            $this->assertContains('https://shop.test'.$path, $urls, $path);
        }
        $this->assertSame(count($urls), count(array_unique($urls)));
        $this->assertMatchesRegularExpression('/<loc>https:\/\/shop\.test\/produkt\/[^<]+<\/loc>\s*<lastmod>\d{4}-\d{2}-\d{2}T[\d:]+[+-]\d{2}:\d{2}<\/lastmod>/', $response->getContent());
    }

    public function test_archived_products_and_categories_and_page_categories_are_left_out(): void
    {
        $archived = Product::visible()->firstOrFail();
        $archived->update(['is_archived' => true]);
        $category = Category::where('slug', 'monitori')->firstOrFail();
        $category->update(['is_archived' => true]);
        Cache::flush();

        $urls = $this->urls($this->get('/sitemap.xml')->getContent());

        $this->assertNotContains('https://shop.test/produkt/'.$archived->slug, $urls);
        $this->assertNotContains('https://shop.test/katalog/monitori', $urls);
        $this->assertNotContains('https://shop.test/katalog/izrabotka-na-saitove', $urls);
    }

    public function test_sitemap_is_cached_until_the_catalog_version_changes(): void
    {
        $product = Product::visible()->firstOrFail();
        $this->get('/sitemap.xml')->assertOk();

        $product->update(['is_archived' => true]); // observer bumps the catalog version
        $urls = $this->urls($this->get('/sitemap.xml')->getContent());

        $this->assertNotContains('https://shop.test/produkt/'.$product->slug, $urls);
    }

    public function test_robots_txt_for_the_storefront_lists_the_rules_and_the_sitemap(): void
    {
        $response = $this->get('/robots.txt')->assertOk();
        $this->assertStringStartsWith('text/plain', $response->headers->get('Content-Type'));
        $body = $response->getContent();

        $this->assertStringContainsString("User-agent: *\n", $body);
        foreach (['/api/', '/kolichka', '/porachka', '/profil', '/zapitvane', '/lyubimi', '/tarsene'] as $path) {
            $this->assertStringContainsString("Disallow: $path\n", $body);
        }
        $this->assertStringContainsString("Sitemap: https://shop.test/sitemap.xml\n", $body);
    }

    public function test_robots_txt_on_the_admin_host_disallows_everything(): void
    {
        $body = $this->call('GET', 'http://admin.shop.test/robots.txt')->assertOk()->getContent();

        $this->assertSame("User-agent: *\nDisallow: /\n", $body);
    }
}
