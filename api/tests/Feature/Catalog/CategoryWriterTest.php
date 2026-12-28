<?php

namespace Tests\Feature\Catalog;

use App\Enums\AttributeType;
use App\Enums\CategoryKind;
use App\Events\CategoryArchived;
use App\Events\CategoryRestored;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\CategoryAttribute;
use App\Models\CategoryGroup;
use App\Models\Product;
use App\Models\SlugRedirect;
use App\Services\Catalog\CatalogRuleException;
use App\Services\Catalog\CategoryGroupWriter;
use App\Services\Catalog\CategoryWriter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CategoryWriterTest extends TestCase
{
    use RefreshDatabase;

    private Admin $admin;

    private CategoryGroup $group;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Queue::fake();
        $this->admin = Admin::factory()->create();
        $this->group = CategoryGroup::factory()->create();
    }

    private function data(array $override = []): array
    {
        return array_replace([
            'name' => 'Монитори',
            'category_group_id' => $this->group->id,
            'kind' => 'listing',
            'description' => 'Описание',
        ], $override);
    }

    private function writer(): CategoryWriter
    {
        return app(CategoryWriter::class);
    }

    private function assertRule(array $data, string $message, string $field, ?Category $existing = null): void
    {
        try {
            $this->writer()->save($data, $existing, $this->admin);
            $this->fail('Expected a rule exception.');
        } catch (CatalogRuleException $e) {
            $this->assertSame([$message, $field], [$e->getMessage(), $e->field()]);
        }
    }

    public function test_validation_messages(): void
    {
        Category::factory()->create(['name' => 'Лаптопи']);

        $this->assertRule($this->data(['name' => ' ']), 'Попълнете „Име на категорията“.', 'name');
        $this->assertRule($this->data(['name' => str_repeat('а', 101)]), '„Име на категорията“ е твърде дълго.', 'name');
        $this->assertRule($this->data(['name' => 'A<b']), 'Името не може да съдържа „<“ или „>“.', 'name');
        $this->assertRule($this->data(['name' => 'лаптопи']), 'Изберете уникално име на категорията.', 'name');
        $this->assertRule($this->data(['description' => str_repeat('а', 1201)]), '„Описание“ е твърде дълго.', 'description');
        $this->assertRule($this->data(['category_group_id' => 999]), 'Изберете група в менюто.', 'category_group_id');
    }

    public function test_a_page_category_needs_a_path_starting_with_a_slash(): void
    {
        $this->assertRule($this->data(['kind' => 'page']), 'Попълнете „Адрес на страницата“.', 'page_path');
        $this->assertRule($this->data(['kind' => 'page', 'page_path' => 'info/x']), '„Адрес на страницата“ трябва да започва с „/“.', 'page_path');

        $page = $this->writer()->save($this->data(['kind' => 'page', 'page_path' => '/info/uslugi']), null, $this->admin);

        $this->assertSame(CategoryKind::Page, $page->kind);
        $this->assertSame('/info/uslugi', $page->page_path);
    }

    public function test_create_appends_at_the_end_and_audits_and_rename_redirects(): void
    {
        Category::factory()->create(['position' => 7]);

        $category = $this->writer()->save($this->data(), null, $this->admin);

        $this->assertSame(8, $category->position);
        $this->assertSame('monitori', $category->slug);
        $this->assertSame('Нова категория: Монитори', AuditLog::latest('id')->first()->summary);

        $renamed = $this->writer()->save($this->data(['name' => 'Монитори и дисплеи']), $category, $this->admin);

        $this->assertSame('monitori-i-displei', $renamed->slug);
        $this->assertTrue(SlugRedirect::where('old_slug', 'monitori')->where('entity_type', 'category')->exists());
        $log = AuditLog::latest('id')->first();
        $this->assertSame(['update', 'Редактирана категория: Монитори и дисплеи'], [$log->action, $log->summary]);
        $this->assertEquals(['from' => 'Монитори', 'to' => 'Монитори и дисплеи'], $log->changes['name']);
    }

    public function test_saving_without_changes_is_not_audited(): void
    {
        $category = $this->writer()->save($this->data(), null, $this->admin);
        $audits = AuditLog::count();

        $this->writer()->save($this->data(), $category, $this->admin);

        $this->assertSame($audits, AuditLog::count());
    }

    public function test_attributes_have_immutable_keys_and_complements_keep_their_order(): void
    {
        $a = Category::factory()->create();
        $b = Category::factory()->create();

        $category = $this->writer()->save($this->data([
            'attributes' => [
                ['key' => 'ram', 'label' => 'RAM', 'type' => 'number', 'unit' => 'GB', 'spec_group' => 'Основни', 'is_filterable' => true],
                ['key' => 'cpu', 'label' => 'Процесор', 'type' => 'enum'],
            ],
            'complements' => [$b->id, $a->id],
        ]), null, $this->admin);

        $this->assertSame(['ram', 'cpu'], $category->attributeDefinitions->pluck('key')->all());
        $this->assertSame([$b->id, $a->id], $category->complements->pluck('id')->all());

        $ram = $category->attributeDefinitions->first();
        $category = $this->writer()->save($this->data([
            'attributes' => [['id' => $ram->id, 'key' => 'hacked', 'label' => 'Памет', 'type' => 'number']],
            'complements' => [$a->id],
        ]), $category, $this->admin);

        $this->assertSame(['ram'], $category->attributeDefinitions->pluck('key')->all());
        $this->assertSame('Памет', $category->attributeDefinitions->first()->label);
        $this->assertSame([$a->id], $category->complements->pluck('id')->all());
    }

    public function test_attribute_and_complement_validation(): void
    {
        $attr = fn (array $o = []) => array_merge(['key' => 'ram', 'label' => 'RAM', 'type' => 'number'], $o);

        $this->assertRule($this->data(['attributes' => [$attr(['label' => ''])]]), 'Попълнете „Име“.', 'attributes.0.label');
        $this->assertRule($this->data(['attributes' => [$attr(['key' => 'Bad Key'])]]), '„Ключ“ трябва да съдържа само малки латински букви, цифри и „_“.', 'attributes.0.key');
        $this->assertRule($this->data(['attributes' => [$attr(), $attr()]]), 'Ключът на атрибута трябва да е уникален в категорията.', 'attributes.1.key');
        $this->assertRule($this->data(['attributes' => [$attr(['type' => 'nope'])]]), 'Изберете тип на атрибута.', 'attributes.0.type');
        $this->assertRule($this->data(['complements' => Category::factory()->count(6)->create()->pluck('id')->all()]), 'Допустими са най-много 5 допълнения.', 'complements');
        $this->assertRule($this->data(['complements' => [Category::factory()->archived()->create()->id]]), 'Изберете валидни допълнения.', 'complements');
    }

    public function test_reorder_rewrites_positions_and_audits_once(): void
    {
        [$a, $b, $c] = Category::factory()->count(3)->sequence(['position' => 5], ['position' => 9], ['position' => 12])->create();

        $this->writer()->reorder([$c->id, $a->id, $b->id], $this->admin);

        $this->assertSame([1, 2, 3], [$c->fresh()->position, $a->fresh()->position, $b->fresh()->position]);
        $this->assertSame(1, AuditLog::where('summary', 'Подредба на категориите')->where('action', 'reorder')->count());

        $this->writer()->reorder([$c->id, $a->id, $b->id], $this->admin); // unchanged
        $this->assertSame(1, AuditLog::where('summary', 'Подредба на категориите')->count());
    }

    public function test_moving_products_audits_the_skus(): void
    {
        $from = Category::factory()->create();
        $to = Category::factory()->create(['name' => 'Периферия']);
        $own = Product::factory()->for($to)->create(['sku' => 'AX-1']);
        $p1 = Product::factory()->for($from)->create(['sku' => 'AX-2']);
        $p2 = Product::factory()->for($from)->create(['sku' => 'AX-3']);

        $moved = $this->writer()->moveProducts($to, [$own->id, $p1->id, $p2->id], $this->admin);

        $this->assertSame(2, $moved);
        $this->assertSame($to->id, $p1->fresh()->category_id);
        $log = AuditLog::latest('id')->first();
        $this->assertSame('Редактирана категория: Периферия', $log->summary);
        $this->assertSame(['AX-2', 'AX-3'], $log->changes['moved_products']['to']);
    }

    public function test_products_cannot_move_into_a_page_category(): void
    {
        $this->expectException(CatalogRuleException::class);

        $this->writer()->moveProducts(Category::factory()->page()->create(), [Product::factory()->create()->id]);
    }

    public function test_archive_hides_products_and_restore_brings_them_back(): void
    {
        Event::fake([CategoryArchived::class, CategoryRestored::class]);
        $category = Category::factory()->create(['name' => 'Стари']);
        $product = Product::factory()->for($category)->create();

        $this->writer()->archive($category, $this->admin);

        $this->assertSame(0, Product::visible()->count());
        Event::assertDispatched(CategoryArchived::class);
        $this->assertSame('Архивирана категория: Стари', AuditLog::latest('id')->first()->summary);

        $this->writer()->restore($category, $this->admin);

        $this->assertSame(1, Product::visible()->whereKey($product->id)->count());
        Event::assertDispatched(CategoryRestored::class);
        $this->assertSame('Възстановена категория: Стари', AuditLog::latest('id')->first()->summary);
    }

    public function test_groups_can_be_renamed_and_reordered_but_not_added_or_removed(): void
    {
        $writer = app(CategoryGroupWriter::class);
        [$a, $b] = CategoryGroup::factory()->count(2)->sequence(['position' => 1], ['position' => 2])->create();
        $this->group->delete();

        $writer->saveAll([['id' => $b->id, 'name' => ' Втора '], ['id' => $a->id, 'name' => 'Първа']], $this->admin);

        $this->assertSame(['Втора', 'Първа'], CategoryGroup::ordered()->pluck('name')->all());
        $log = AuditLog::latest('id')->first();
        $this->assertSame(['update', 'category_group', 'Редактирани групи в менюто'], [$log->action, $log->entity_type, $log->summary]);

        $this->expectException(CatalogRuleException::class);
        $this->expectExceptionMessage('Групите в менюто не могат да се добавят или премахват.');
        $writer->saveAll([['id' => $b->id, 'name' => 'Втора'], ['id' => $a->id, 'name' => 'Първа'], ['id' => 9999, 'name' => 'Нова']]);
    }

    public function test_group_names_are_validated(): void
    {
        $this->expectExceptionMessage('Името на групата е задължително (до 60 знака).');

        app(CategoryGroupWriter::class)->saveAll([['id' => $this->group->id, 'name' => str_repeat('а', 61)]]);
    }

    public function test_the_attribute_type_is_an_enum(): void
    {
        $category = $this->writer()->save($this->data(['attributes' => [['key' => 'x', 'label' => 'X', 'type' => AttributeType::Boolean]]]), null, $this->admin);

        $this->assertSame(AttributeType::Boolean, CategoryAttribute::where('category_id', $category->id)->first()->type);
    }
}
