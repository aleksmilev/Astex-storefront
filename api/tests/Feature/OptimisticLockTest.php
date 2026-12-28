<?php

namespace Tests\Feature;

use App\Filament\Support\OptimisticLockGuard;
use App\Filament\Support\StaleRecordException;
use App\Models\Admin;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Livewire\Livewire;
use Tests\Support\Lockable\EditThing;
use Tests\Support\Lockable\Thing;
use Tests\TestCase;

class OptimisticLockTest extends TestCase
{
    use RefreshDatabase;

    private const MESSAGE = 'Записът е променен от друг потребител. Презаредете и опитайте отново.';

    protected function setUp(): void
    {
        parent::setUp();

        Schema::create('lockable_things', function ($table) {
            $table->id();
            $table->string('name');
            $table->timestampsTz(6);
        });

        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');
    }

    private function thing(string $name = 'Първо'): Thing
    {
        return Thing::create(['name' => $name]);
    }

    public function test_the_timestamp_round_trips_with_microseconds(): void
    {
        $thing = $this->thing();

        $stored = DB::table('lockable_things')->where('id', $thing->id)->value('updated_at');

        $this->assertMatchesRegularExpression('/\.\d{1,6}\+/', $stored);
        $this->assertSame(OptimisticLockGuard::token($thing), OptimisticLockGuard::currentToken($thing));
        $this->assertMatchesRegularExpression('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/', OptimisticLockGuard::token($thing));
    }

    public function test_two_saves_in_the_same_second_get_different_tokens(): void
    {
        $thing = $this->thing();
        $first = OptimisticLockGuard::token($thing);

        $this->pinToStartOfSecond();
        $thing->update(['name' => 'Второ']);
        usleep(50);
        $thing->update(['name' => 'Трето']);

        $this->assertNotSame($first, OptimisticLockGuard::token($thing));
        $this->assertSame(OptimisticLockGuard::token($thing), OptimisticLockGuard::currentToken($thing));
    }

    public function test_saving_an_untouched_record_works_and_moves_the_token(): void
    {
        $thing = $this->thing();
        $before = OptimisticLockGuard::currentToken($thing);

        Livewire::test(EditThing::class, ['record' => $thing->getKey()])
            ->assertFormSet(['name' => 'Първо', 'lock_updated_at' => $before])
            ->fillForm(['name' => 'Ново'])
            ->call('save')
            ->assertHasNoFormErrors()
            ->assertNotNotified(self::MESSAGE);

        $this->assertSame('Ново', $thing->fresh()->name);
        $this->assertNotSame($before, OptimisticLockGuard::currentToken($thing));
    }

    public function test_a_concurrent_save_is_refused_and_data_is_unchanged(): void
    {
        $thing = $this->thing();

        $page = Livewire::test(EditThing::class, ['record' => $thing->getKey()])->fillForm(['name' => 'От първия']);

        // Someone else saves between the load and the save.
        Thing::whereKey($thing->id)->first()->update(['name' => 'От втория']);

        $page->call('save')->assertNotified(self::MESSAGE);

        $this->assertSame('От втория', $thing->fresh()->name);
    }

    public function test_the_stale_notification_is_persistent_with_a_reload_action(): void
    {
        $notification = (new StaleRecordException)->notification();

        $this->assertSame(self::MESSAGE, $notification->getTitle());
        $this->assertSame('persistent', $notification->getDuration());
        $this->assertSame('Презареди', $notification->getActions()[0]->getLabel());
    }

    public function test_assert_fresh_throws_for_stale_missing_and_null_tokens(): void
    {
        $thing = $this->thing();
        $token = OptimisticLockGuard::token($thing);

        OptimisticLockGuard::assertFresh($thing, $token);
        $this->addToAssertionCount(1);

        $this->expectException(StaleRecordException::class);
        OptimisticLockGuard::assertFresh($thing, null);
    }

    public function test_assert_fresh_fails_after_the_record_changed(): void
    {
        $thing = $this->thing();
        $token = OptimisticLockGuard::token($thing);

        usleep(2000);
        $thing->update(['name' => 'Друго']);

        $this->expectExceptionMessage(self::MESSAGE);
        OptimisticLockGuard::assertFresh($thing, $token);
    }

    public function test_assert_fresh_fails_when_the_row_is_gone(): void
    {
        $thing = $this->thing();
        $token = OptimisticLockGuard::token($thing);
        DB::table('lockable_things')->delete();

        $this->assertFalse(OptimisticLockGuard::isFresh($thing, $token));
    }

    private function pinToStartOfSecond(): void
    {
        $this->travelTo(now()->startOfSecond()->addMicroseconds(100));
    }
}
