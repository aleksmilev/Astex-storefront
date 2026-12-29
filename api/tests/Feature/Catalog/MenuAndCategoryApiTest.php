<?php

namespace Tests\Feature\Catalog;

use App\Models\Category;
use App\Models\CategoryGroup;
use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Tests\Support\SeedsDemoCatalog;
use Tests\TestCase;

class MenuAndCategoryApiTest extends TestCase
{
    use SeedsDemoCatalog;

    public function test_menu_lists_groups_and_categories_in_menu_order(): void
    {
        $json = $this->getJson('/api/menu')->assertOk()->json();

        $this->assertSame(
            ['Компютри и периферия', 'ИТ инфраструктура', 'Софтуер и услуги'],
            array_column($json['groups'], 'name'),
        );
        $this->assertCount(12, $json['categories']);
        $this->assertSame(
            ['Лаптопи', 'Настолни компютри', 'Монитори', 'Принтери и МФУ', 'Периферия и аксесоари'],
            array_column($json['groups'][0]['categories'], 'name'),
        );
        $this->assertSame(
            array_merge(...array_map(fn ($g) => array_column($g['categories'], 'slug'), $json['groups'])),
            array_column($json['categories'], 'slug'),
        );
        $this->assertSame(
            ['name' => 'Лаптопи', 'slug' => 'laptopi', 'kind' => 'listing', 'icon' => 'laptop', 'path' => '/katalog/laptopi', 'product_count' => 9],
            $json['groups'][0]['categories'][0],
        );
    }

    public function test_page_categories_link_to_their_page_path_with_no_products(): void
    {
        $last = $this->getJson('/api/menu')->json('groups.2.categories');

        $this->assertSame(
            ['name' => 'Изработка на сайтове', 'slug' => 'izrabotka-na-saitove', 'kind' => 'page', 'icon' => 'web', 'path' => '/izrabotka-na-saitove', 'product_count' => 0],
            $last[1],
        );
        $this->assertSame('/info/uslugi-i-poddrazhka', $last[2]['path']);
    }

    public function test_product_count_ignores_archived_products(): void
    {
        Product::where('sku', 'AX-1001')->update(['is_archived' => true]);

        $this->assertSame(8, $this->getJson('/api/menu')->json('groups.0.categories.0.product_count'));
    }

    public function test_archived_categories_and_empty_groups_are_skipped(): void
    {
        $group = CategoryGroup::where('name', 'ИТ инфраструктура')->first();
        Category::where('category_group_id', $group->id)->update(['is_archived' => true]);

        $json = $this->getJson('/api/menu')->json();

        $this->assertCount(2, $json['groups']);
        $this->assertCount(8, $json['categories']);
    }

    public function test_menu_uses_a_constant_number_of_queries(): void
    {
        DB::enableQueryLog();
        $this->getJson('/api/menu')->assertOk();
        $this->assertLessThanOrEqual(5, count(DB::getQueryLog()));
    }

    public function test_category_show_returns_head_data(): void
    {
        $this->getJson('/api/categories/laptopi')
            ->assertOk()
            ->assertJsonPath('kind', 'listing')
            ->assertJsonPath('name', 'Лаптопи')
            ->assertJsonPath('slug', 'laptopi')
            ->assertJsonPath('description', 'Бизнес лаптопи с фактура, гаранция и цена за количество.')
            ->assertJsonPath('group.name', 'Компютри и периферия')
            ->assertJsonPath('product_count', 9)
            ->assertJsonPath('id', Category::query()->where('slug', 'laptopi')->value('id'))
            ->assertJsonStructure(['meta_title', 'meta_description', 'image']);
    }

    public function test_category_head_lists_filterable_attributes_in_order(): void
    {
        $keys = $this->getJson('/api/categories/laptopi')->assertOk()->json('attributes');

        $this->assertSame(['cpu', 'ram_gb', 'screen_in'], array_column($keys, 'key'));
        $this->assertSame('Процесор', $keys[0]['label']);

        $this->getJson('/api/categories/monitori')->assertOk()->assertJsonPath('attributes', []);
    }

    public function test_page_category_answers_with_its_path(): void
    {
        $this->getJson('/api/categories/izrabotka-na-saitove')
            ->assertOk()
            ->assertExactJson(['kind' => 'page', 'path' => '/izrabotka-na-saitove']);
    }

    public function test_archived_and_unknown_categories_are_404(): void
    {
        Category::where('slug', 'monitori')->update(['is_archived' => true]);

        $this->getJson('/api/categories/monitori')->assertNotFound()->assertExactJson(['message' => 'Категорията не е намерена.']);
        $this->getJson('/api/categories/nqma-takava')->assertNotFound()->assertExactJson(['message' => 'Категорията не е намерена.']);
    }

    public function test_renamed_category_old_slug_returns_a_redirect_hint(): void
    {
        Category::where('slug', 'laptopi')->first()->update(['name' => 'Преносими компютри']);

        $new = Category::where('name', 'Преносими компютри')->first()->slug;
        $this->assertNotSame('laptopi', $new);

        $this->getJson('/api/categories/laptopi')
            ->assertNotFound()
            ->assertExactJson(['message' => 'Категорията не е намерена.', 'redirect' => ['slug' => $new]]);
        $this->getJson("/api/categories/$new")->assertOk();
    }

    public function test_redirect_to_an_archived_category_is_not_offered(): void
    {
        $category = Category::where('slug', 'laptopi')->first();
        $category->update(['name' => 'Преносими компютри']);
        $category->refresh()->update(['is_archived' => true]);

        $this->getJson('/api/categories/laptopi')->assertNotFound()->assertJsonMissingPath('redirect');
    }
}
