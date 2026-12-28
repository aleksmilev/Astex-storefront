<?php

namespace Tests\Feature;

use App\Events\CategoryArchived;
use App\Filament\Resources\CategoryResource\Pages\CreateCategory;
use App\Filament\Resources\CategoryResource\Pages\EditCategory;
use App\Filament\Resources\CategoryResource\Pages\ListCategories;
use App\Filament\Resources\CategoryResource\RelationManagers\ProductsRelationManager;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\CategoryAttribute;
use App\Models\CategoryGroup;
use App\Models\Product;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Livewire\Features\SupportTesting\Testable;
use Livewire\Livewire;
use Tests\TestCase;

class CategoryAdminTest extends TestCase
{
    use RefreshDatabase;

    private CategoryGroup $group;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        Queue::fake();
        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');
        $this->group = CategoryGroup::factory()->create(['name' => 'Компютри']);
    }

    private function create(array $form = []): Testable
    {
        return Livewire::test(CreateCategory::class)->fillForm(array_replace([
            'name' => 'Камери',
            'category_group_id' => $this->group->id,
            'kind' => 'listing',
        ], $form))->call('create');
    }

    public function test_a_new_category_is_appended_and_audited(): void
    {
        $existing = Category::factory()->create(['category_group_id' => $this->group->id]);

        $this->create()->assertHasNoFormErrors();

        $new = Category::query()->where('name', 'Камери')->firstOrFail();
        $this->assertSame('kameri', $new->slug);
        $this->assertGreaterThan($existing->position, $new->position);
        $this->assertDatabaseHas('audit_logs', ['entity_type' => 'category', 'entity_id' => (string) $new->id]);
    }

    public function test_name_rules_show_the_bulgarian_messages(): void
    {
        Category::factory()->create(['name' => 'Камери', 'category_group_id' => $this->group->id]);

        $this->create(['name' => ''])->assertHasFormErrors(['name']);
        $this->create(['name' => str_repeat('а', 101)])->assertHasFormErrors(['name']);
        $this->create(['name' => 'a<b'])->assertHasFormErrors(['name']);
        $this->create(['name' => 'камери'])->assertHasFormErrors(['name']);
        $this->assertSame(1, Category::query()->count());
    }

    public function test_a_page_category_needs_a_path_starting_with_a_slash(): void
    {
        $this->create(['kind' => 'page', 'page_path' => ''])->assertHasFormErrors(['page_path']);
        $this->create(['kind' => 'page', 'page_path' => 'info/x'])->assertHasFormErrors(['page_path']);
        $this->create(['kind' => 'page', 'page_path' => '/info/x'])->assertHasNoFormErrors();

        $this->assertSame('/info/x', Category::query()->where('name', 'Камери')->value('page_path'));
    }

    public function test_attributes_get_a_key_that_is_frozen_after_creation(): void
    {
        $this->create(['attributes' => [['label' => 'Диагонал', 'key' => 'diagonal', 'type' => 'number', 'unit' => 'инча', 'spec_group' => '', 'is_filterable' => true]]]);
        $category = Category::query()->where('name', 'Камери')->firstOrFail();
        $attribute = CategoryAttribute::query()->where('category_id', $category->id)->firstOrFail();
        $this->assertSame('diagonal', $attribute->key);

        $edit = Livewire::test(EditCategory::class, ['record' => $category->getRouteKey()]);
        $state = $edit->get('data.attributes');
        $uuid = array_key_first($state);
        $this->assertSame($attribute->id, $state[$uuid]['id']);

        $edit->set("data.attributes.{$uuid}.label", 'Размер')->set("data.attributes.{$uuid}.key", 'hacked')->call('save')->assertHasNoFormErrors();

        $attribute->refresh();
        $this->assertSame('Размер', $attribute->label);
        $this->assertSame('diagonal', $attribute->key);
    }

    public function test_complements_are_limited_to_five(): void
    {
        $others = Category::factory()->count(6)->create(['category_group_id' => $this->group->id]);

        $this->create(['complements' => $others->map(fn ($c) => ['complement' => $c->id])->all()])
            ->assertHasFormErrors(['complements']);

        $this->create(['complements' => $others->take(5)->map(fn ($c) => ['complement' => $c->id])->all()])
            ->assertHasNoFormErrors();
        $this->assertSame(5, Category::query()->where('name', 'Камери')->firstOrFail()->complements()->count());
    }

    public function test_renaming_writes_a_redirect_and_a_noop_save_changes_nothing(): void
    {
        $category = Category::factory()->create(['name' => 'Стар', 'category_group_id' => $this->group->id]);
        $oldSlug = $category->slug;

        Livewire::test(EditCategory::class, ['record' => $category->getRouteKey()])->call('save')->assertHasNoFormErrors();
        $this->assertSame(0, AuditLog::query()->where('entity_type', 'category')->where('action', 'update')->count());

        Livewire::test(EditCategory::class, ['record' => $category->getRouteKey()])
            ->fillForm(['name' => 'Нов'])->call('save')->assertHasNoFormErrors();

        $this->assertSame('nov', $category->refresh()->slug);
        $this->assertDatabaseHas('slug_redirects', ['old_slug' => $oldSlug]);
    }

    public function test_the_list_is_ordered_and_reordering_rewrites_one_global_order(): void
    {
        $a = Category::factory()->create(['category_group_id' => $this->group->id, 'position' => 1]);
        $b = Category::factory()->create(['category_group_id' => $this->group->id, 'position' => 2]);
        $c = Category::factory()->create(['category_group_id' => $this->group->id, 'position' => 3]);

        Livewire::test(ListCategories::class)
            ->assertCanSeeTableRecords([$a, $b, $c], inOrder: true)
            ->call('reorderTable', [$c->id, $a->id, $b->id]);

        $this->assertSame([1, 2, 3], [$c->refresh()->position, $a->refresh()->position, $b->refresh()->position]);
        $this->assertSame(1, AuditLog::query()->where('summary', 'Подредба на категориите')->count());
    }

    public function test_groups_can_be_renamed_and_reordered_but_not_added(): void
    {
        $second = CategoryGroup::factory()->create(['name' => 'Мрежи']);

        Livewire::test(ListCategories::class)
            ->callAction('groups', ['groups' => [['id' => $second->id, 'name' => 'Мрежи и сървъри'], ['id' => $this->group->id, 'name' => 'Компютри']]])
            ->assertNotified('Групите са запазени.');

        $this->assertSame('Мрежи и сървъри', $second->refresh()->name);
        $this->assertSame(1, $second->position);

        Livewire::test(ListCategories::class)
            ->callAction('groups', ['groups' => [['id' => $second->id, 'name' => 'Мрежи'], ['id' => 999, 'name' => 'Нова']]])
            ->assertNotified('Групите в менюто не могат да се добавят или премахват.');
    }

    public function test_archive_hides_products_and_restore_brings_them_back(): void
    {
        Event::fake([CategoryArchived::class]);
        $category = Category::factory()->create(['category_group_id' => $this->group->id]);
        $product = Product::factory()->create(['category_id' => $category->id]);

        Livewire::test(ListCategories::class)
            ->assertTableActionVisible('archive', $category)->assertTableActionHidden('restore', $category)
            ->callTableAction('archive', $category)->assertNotified('Категорията е архивирана.');

        Event::assertDispatched(CategoryArchived::class);
        $this->assertFalse(Product::query()->visible()->whereKey($product->id)->exists());

        Livewire::test(ListCategories::class)
            ->callTableAction('restore', $category)->assertNotified('Категорията е възстановена.');
        $this->assertTrue(Product::query()->visible()->whereKey($product->id)->exists());
    }

    public function test_the_archive_confirmation_uses_the_demo_texts(): void
    {
        $category = Category::factory()->create(['category_group_id' => $this->group->id]);

        Livewire::test(ListCategories::class)->assertTableActionExists('archive', fn ($action): bool => $action->getModalHeading() === 'Архивиране на категория'
            && str_contains((string) $action->getModalDescription(), 'Данните се запазват.')
            && $action->getModalSubmitActionLabel() === 'Архивирай', $category);
    }

    public function test_products_from_other_categories_can_be_moved_in_and_the_skus_are_audited(): void
    {
        $target = Category::factory()->create(['category_group_id' => $this->group->id]);
        $other = Category::factory()->create(['category_group_id' => $this->group->id, 'name' => 'Друга']);
        $p1 = Product::factory()->create(['category_id' => $other->id, 'sku' => 'AX-9001']);
        $p2 = Product::factory()->create(['category_id' => $other->id, 'sku' => 'AX-9002']);

        Livewire::test(EditCategory::class, ['record' => $target->getRouteKey()])
            ->callAction('moveProducts', ['products' => [$p1->id, $p2->id]])
            ->assertNotified();

        $this->assertSame($target->id, $p1->refresh()->category_id);
        $this->assertSame($target->id, $p2->refresh()->category_id);
        $log = AuditLog::query()->where('entity_id', (string) $target->id)->latest('id')->firstOrFail();
        $this->assertStringContainsString('AX-9001', json_encode($log->changes, JSON_UNESCAPED_UNICODE));
        $this->assertStringContainsString('AX-9002', json_encode($log->changes, JSON_UNESCAPED_UNICODE));
    }

    public function test_the_products_relation_lists_the_category_products_only_for_listing_categories(): void
    {
        $category = Category::factory()->create(['category_group_id' => $this->group->id]);
        $mine = Product::factory()->create(['category_id' => $category->id]);
        $theirs = Product::factory()->create();

        Livewire::test(ProductsRelationManager::class, ['ownerRecord' => $category, 'pageClass' => EditCategory::class])
            ->assertCanSeeTableRecords([$mine])->assertCanNotSeeTableRecords([$theirs]);

        $page = Category::factory()->create(['category_group_id' => $this->group->id, 'kind' => 'page', 'page_path' => '/x']);
        $this->assertFalse(ProductsRelationManager::canViewForRecord($page, EditCategory::class));
    }

    public function test_the_list_shows_the_path_product_count_and_group(): void
    {
        $category = Category::factory()->create(['name' => 'Лаптопи', 'category_group_id' => $this->group->id]);
        Product::factory()->count(2)->create(['category_id' => $category->id]);
        Product::factory()->archived()->create(['category_id' => $category->id]);

        Livewire::test(ListCategories::class)->assertSee('2 активни продукта')->assertSee('Компютри')->assertSee('Активна');
    }
}
