<?php

namespace Tests\Feature;

use App\Filament\Support\Nav;
use App\Models\Admin;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminPanelAccessTest extends TestCase
{
    use RefreshDatabase;

    private const PLACEHOLDERS = ['orders', 'inquiries'];

    public function test_guest_is_redirected_to_login(): void
    {
        $this->get('/admin')->assertRedirect('/admin/login');
    }

    public function test_login_page_is_bulgarian_and_branded(): void
    {
        $this->get('/admin/login')->assertOk()->assertSee('Astex')->assertDontSee('fonts.bunny.net')->assertDontSee('fonts.googleapis.com');
    }

    public function test_active_admin_sees_the_dashboard_with_a_welcome(): void
    {
        $admin = Admin::factory()->create(['name' => 'Мария']);

        $this->actingAs($admin, 'admin')->get('/admin')->assertOk()->assertSee('Добре дошли, Мария');
    }

    public function test_inactive_admin_is_refused(): void
    {
        $admin = Admin::factory()->inactive()->create();

        $this->actingAs($admin, 'admin')->get('/admin')->assertForbidden();
    }

    public function test_every_placeholder_page_loads(): void
    {
        $this->actingAs(Admin::factory()->create(), 'admin');

        foreach (self::PLACEHOLDERS as $slug) {
            $this->get("/admin/{$slug}")->assertOk()->assertSee('Този раздел ще бъде добавен скоро.');
        }
    }

    public function test_navigation_follows_the_demo_order(): void
    {
        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');

        $groups = collect(Filament::getNavigation())->keyBy(fn ($g) => $g->getLabel());

        $this->assertSame(
            ['Продукти', 'Категории', 'Начална страница', 'Информационни страници', 'Текстове на сайта', 'Промоции', 'Пакети', 'Поръчки', 'Запитвания', 'Абонати за бюлетина'],
            collect($groups[Nav::GROUP_SHOP]->getItems())->map->getLabel()->values()->all(),
        );
        $this->assertSame(
            [Nav::PRODUCTS, Nav::CATEGORIES, Nav::HOME, Nav::INFO_PAGES, Nav::SITE_TEXTS, Nav::PROMOTIONS, Nav::PACKS, Nav::ORDERS, Nav::INQUIRIES, Nav::NEWSLETTER],
            collect($groups[Nav::GROUP_SHOP]->getItems())->map->getSort()->values()->all(),
        );
    }
}
