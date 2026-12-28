<?php

namespace Tests\Feature\Catalog;

use App\Enums\CategoryKind;
use App\Models\Brand;
use App\Models\Category;
use App\Models\CategoryGroup;
use App\Models\Pack;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CatalogStructureTest extends TestCase
{
    use RefreshDatabase;

    public function test_category_name_is_unique_ignoring_case(): void
    {
        Category::factory()->create(['name' => 'Лаптопи']);

        $this->expectException(QueryException::class);
        Category::factory()->create(['name' => 'ЛАПТОПИ']);
    }

    public function test_brand_name_is_unique_ignoring_case(): void
    {
        Brand::factory()->create(['name' => 'Lenovo', 'slug' => 'lenovo']);

        $this->expectException(QueryException::class);
        Brand::factory()->create(['name' => 'LENOVO', 'slug' => 'lenovo-2']);
    }

    public function test_a_page_category_needs_a_page_path(): void
    {
        $this->expectException(QueryException::class);
        Category::factory()->create(['kind' => CategoryKind::Page, 'page_path' => null]);
    }

    public function test_a_page_category_with_a_path_is_valid_and_links_there(): void
    {
        $page = Category::factory()->page('/izrabotka-na-saitove')->create();

        $this->assertSame('/izrabotka-na-saitove', $page->link());
    }

    public function test_listing_category_links_to_the_catalog(): void
    {
        $c = Category::factory()->create(['slug' => 'laptopi']);

        $this->assertSame('/katalog/laptopi', $c->link());
    }

    public function test_a_category_cannot_complement_itself(): void
    {
        $c = Category::factory()->create();

        $this->expectException(QueryException::class);
        $c->complements()->attach($c->id, ['position' => 1]);
    }

    public function test_complements_come_back_in_position_order(): void
    {
        $c = Category::factory()->create();
        [$a, $b, $d] = Category::factory()->count(3)->create()->all();
        $c->complements()->attach([$d->id => ['position' => 3], $a->id => ['position' => 1], $b->id => ['position' => 2]]);

        $this->assertSame([$a->id, $b->id, $d->id], $c->complements()->pluck('categories.id')->all());
    }

    public function test_category_scopes_and_menu_order(): void
    {
        $g1 = CategoryGroup::factory()->create(['position' => 1]);
        $g2 = CategoryGroup::factory()->create(['position' => 2]);
        $b = Category::factory()->for($g2, 'group')->create(['position' => 1]);
        $a2 = Category::factory()->for($g1, 'group')->create(['position' => 2]);
        $a1 = Category::factory()->for($g1, 'group')->create(['position' => 1]);
        $archived = Category::factory()->for($g1, 'group')->archived()->create(['position' => 3]);
        $page = Category::factory()->for($g2, 'group')->page()->create(['position' => 2]);

        $this->assertSame(
            [$a1->id, $a2->id, $archived->id, $b->id, $page->id],
            Category::ordered()->pluck('categories.id')->all(),
        );
        $this->assertEqualsCanonicalizing(
            [$a1->id, $a2->id, $b->id, $page->id],
            Category::active()->pluck('id')->all(),
        );
        $this->assertEqualsCanonicalizing(
            [$a1->id, $a2->id, $archived->id, $b->id],
            Category::listing()->pluck('id')->all(),
        );
        $this->assertSame([$a1->id, $a2->id, $archived->id], $g1->categories()->pluck('id')->all());
        $this->assertSame([$g1->id, $g2->id], CategoryGroup::ordered()->pluck('id')->all());
    }

    public function test_pack_scopes_and_defaults(): void
    {
        $second = Pack::factory()->create(['position' => 2]);
        $first = Pack::factory()->create(['position' => 1]);
        $hidden = Pack::factory()->hidden()->create(['position' => 3]);

        $this->assertSame([$first->id, $second->id], Pack::visible()->ordered()->pluck('id')->all());
        $this->assertSame([$first->id, $second->id, $hidden->id], Pack::ordered()->pluck('id')->all());

        $bare = Pack::create(['name' => 'X', 'title' => 'X', 'seats' => '1', 'items' => ['a']])->fresh();
        $this->assertSame('Цена според избраната конфигурация', $bare->note);
        $this->assertSame('Поискай оферта за пакета', $bare->cta_label);
        $this->assertSame(['a'], $bare->items);
    }

    public function test_pack_image_url_prefers_variant_then_original(): void
    {
        $pack = Pack::factory()->make(['image_path' => 'packs/1/ab.jpg', 'image_variants' => ['card' => 'packs/1/ab-card.webp']]);
        $this->assertStringEndsWith('/storage/packs/1/ab-card.webp', $pack->imageUrl('card'));
        $this->assertStringEndsWith('/storage/packs/1/ab.jpg', $pack->imageUrl('full'));
        $this->assertNull(Pack::factory()->make()->imageUrl());
    }
}
