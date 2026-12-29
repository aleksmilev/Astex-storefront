<?php

namespace Tests\Feature\Content;

use App\Filament\Pages\SiteTexts;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\ContentEntry;
use Database\Seeders\ContentAssetsSeeder;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Livewire\Livewire;
use Tests\TestCase;

class SiteTextsAdminTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Cache::flush();
        $this->seed(ContentAssetsSeeder::class);
        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');
    }

    public function test_page_lists_every_group_with_its_buttons(): void
    {
        $this->get('/admin/site-texts')
            ->assertOk()
            ->assertSee('Текстове на сайта')
            ->assertSee('Горна лента')
            ->assertSee('Основен банер')
            ->assertSee('Информационен блок 2')
            ->assertSee('Контакти: поддръжка')
            ->assertSee('Връзка 4')
            ->assertSee('Работно време')
            ->assertSee('Запази')
            ->assertSee('Върни по подразбиране')
            ->assertSee('Алтернативен текст');
    }

    public function test_form_is_filled_with_defaults_and_stored_overrides(): void
    {
        ContentEntry::create(['key' => 'shared.hours', 'value' => 'Всеки ден']);

        Livewire::test(SiteTexts::class)
            ->assertSet('data.shared__topbar.shared__hours', 'Всеки ден')
            ->assertSet('data.shared__topbar.shared__phone', '+359 2 000 00 00')
            ->assertSet('data.home__hero.home__hero__title', "Техника за работа.\nИ за всеки ден.")
            ->assertSet('data.home__hero.img__home__hero__alt', 'Модерно работно пространство с лаптоп и монитор');
    }

    public function test_invalid_phone_shows_the_demo_message_and_stores_nothing(): void
    {
        Livewire::test(SiteTexts::class)
            ->set('data.shared__topbar.shared__phone', 'abc')
            ->call('saveGroup', 'shared.topbar')
            ->assertHasErrors(['data.shared__topbar.shared__phone' => 'Въведете валиден телефон за „Телефон“.']);

        $this->assertSame(0, ContentEntry::count());
        $this->assertSame(0, AuditLog::count());
    }

    public function test_empty_field_and_bad_url_use_the_demo_messages(): void
    {
        Livewire::test(SiteTexts::class)
            ->set('data.shared__topbar.shared__hours', '  ')
            ->set('data.shared__topbar.shared__link1__href', 'javascript:x')
            ->call('saveGroup', 'shared.topbar')
            ->assertHasErrors([
                'data.shared__topbar.shared__hours' => 'Попълнете „Работно време“.',
                'data.shared__topbar.shared__link1__href' => 'Въведете валиден адрес за „Адрес“.',
            ]);
    }

    public function test_valid_save_writes_the_row_audits_and_is_served_by_the_api(): void
    {
        Livewire::test(SiteTexts::class)
            ->set('data.shared__topbar.shared__hours', 'Пон–Съб: 09:00 – 14:00')
            ->call('saveGroup', 'shared.topbar')
            ->assertHasNoErrors()
            ->assertNotified('Промените са запазени.');

        $this->assertSame('Пон–Съб: 09:00 – 14:00', ContentEntry::find('shared.hours')->value);
        $this->assertSame('Редактирана част от сайта: Горна лента', AuditLog::sole()->summary);
        $this->assertSame('Пон–Съб: 09:00 – 14:00', $this->getJson('/api/content')->json('texts')['shared.hours']);
    }

    public function test_saving_one_group_refreshes_the_shared_fields_of_the_other(): void
    {
        Livewire::test(SiteTexts::class)
            ->set('data.shared__footer.shared__phone', '+359 2 111 11 11')
            ->set('data.home__hero.home__hero__cta', 'Не е запазено')
            ->call('saveGroup', 'shared.footer')
            ->assertSet('data.shared__topbar.shared__phone', '+359 2 111 11 11')
            ->assertSet('data.home__hero.home__hero__cta', 'Не е запазено');
    }

    public function test_image_slot_can_be_replaced_with_new_alt(): void
    {
        Storage::disk('public')->putFileAs('content', UploadedFile::fake()->image('b.jpg', 40, 30), 'banner.jpg');

        Livewire::test(SiteTexts::class)
            ->set('data.home__hero.img__home__hero', 'content/banner.jpg')
            ->set('data.home__hero.img__home__hero__alt', 'Нов банер')
            ->call('saveGroup', 'home.hero')
            ->assertHasNoErrors();

        $image = $this->getJson('/api/content')->json('images')['home.hero'];
        $this->assertSame('/storage/content/banner.jpg', $image['url']);
        $this->assertSame('Нов банер', $image['alt']);
    }

    public function test_reset_removes_the_rows_and_restores_the_defaults(): void
    {
        ContentEntry::create(['key' => 'home.hero.cta', 'value' => 'Друг текст']);

        Livewire::test(SiteTexts::class)
            ->assertSet('data.home__hero.home__hero__cta', 'Друг текст')
            ->call('resetGroup', 'home.hero')
            ->assertSet('data.home__hero.home__hero__cta', 'Разгледай продуктите')
            ->assertNotified('Върнато е по подразбиране.');

        $this->assertNull(ContentEntry::find('home.hero.cta'));
        $this->assertSame('Върната по подразбиране част от сайта: Основен банер', AuditLog::sole()->summary);
    }

    public function test_reset_of_the_footer_keeps_the_shared_phone(): void
    {
        ContentEntry::create(['key' => 'shared.phone', 'value' => '+359 2 111 11 11']);
        ContentEntry::create(['key' => 'shared.company', 'value' => 'Друга фирма']);

        Livewire::test(SiteTexts::class)->call('resetGroup', 'shared.footer');

        $this->assertNotNull(ContentEntry::find('shared.phone'));
        $this->assertNull(ContentEntry::find('shared.company'));
    }

    public function test_unknown_group_is_404(): void
    {
        Livewire::test(SiteTexts::class)->call('saveGroup', 'nope')->assertNotFound();
    }

    public function test_guests_are_redirected(): void
    {
        auth('admin')->logout();

        $this->get('/admin/site-texts')->assertRedirect();
    }
}
